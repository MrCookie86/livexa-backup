import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

type Status = { status: 'not_submitted' | 'pending' | 'review_required' | 'rejected' | 'reviewed'; revision?: number; declared_adult: boolean; identity_verified: boolean; payout_enabled: boolean };
const labels: Record<Status['status'], string> = { not_submitted: 'Not submitted', pending: 'Awaiting review', review_required: 'Correction required', rejected: 'Rejected', reviewed: 'Declaration reviewed' };
function validStatus(value: unknown): value is Status {
  if (!value || typeof value !== 'object') return false;
  const v = value as Status;
  return Object.prototype.hasOwnProperty.call(labels, v.status) && typeof v.declared_adult === 'boolean' && v.identity_verified === false && v.payout_enabled === false;
}

type Fixture = {id:string;kind:string;status:string;revision:number;attempt:number};
const fixtureKinds = [{id:'national_id_front',label:'CNIC front'},{id:'national_id_back',label:'CNIC back'},{id:'passport',label:'Passport'}];
function SyntheticDocumentPanel({revision,canSubmit}:{revision:number;canSubmit:boolean}) {
  const [rows,setRows]=useState<Fixture[] | null>(null);
  const [message,setMessage]=useState('');
  const [working,setWorking]=useState(false);
  const running=useRef(false);
  const alive=useRef(true);
  async function load() {
    const {data,error}=await supabase.rpc('livexa_kyc_fixture_list_v1');
    if(error || !Array.isArray(data)) throw new Error('load');
    if(alive.current) setRows((data as Fixture[]).filter(r=>r.revision===revision));
  }
  async function run(kind?:string) {
    if(running.current) return;
    running.current=true;setWorking(true);setMessage('');
    try {
      if(kind) {const {error}=await supabase.rpc('livexa_kyc_fixture_submit_v1',{p_kind:kind,p_revision:revision});if(error) throw new Error('submit');}
      await load();
    } catch {if(alive.current){setRows(null);setMessage('Unable to confirm document test status. Refresh and retry.');}}
    finally {running.current=false;if(alive.current)setWorking(false);}
  }
  useEffect(()=>{alive.current=true;void run();return()=>{alive.current=false;};},[revision]);
  return <View style={s.panel}><Text style={s.title}>Document workflow test</Text><Text style={s.muted}>Synthetic fixtures only. No camera, files, real identity numbers or genuine verification.</Text>
    {working && <ActivityIndicator color="#2DD4BF"/>}{!!message && <Text style={s.error}>{message}</Text>}
    {rows && fixtureKinds.map(k=>{const latest=rows.filter(r=>r.kind===k.id).sort((a,b)=>b.attempt-a.attempt)[0];const allowed=canSubmit && (!latest || ['rejected','purged'].includes(latest.status));return <View key={k.id} style={{gap:8}}><Text style={s.label}>{k.label} · {latest?.status ?? 'Not submitted'}</Text>{allowed && <Pressable disabled={working} onPress={()=>{void run(k.id);}} style={[s.secondary,working && s.disabled]}><Text style={s.label}>Submit synthetic fixture</Text></Pressable>}</View>;})}
    <Pressable disabled={working} onPress={()=>{void run();}} style={[s.secondary,working && s.disabled]}><Text style={s.label}>Refresh document status</Text></Pressable></View>;
}

export default function LivexaIdentityScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dob, setDob] = useState('');
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const generation = useRef(0);
  const locked = useRef(false);
  async function refresh() {
    if (locked.current) return;
    locked.current = true;
    const token = ++generation.current;
    setBusy(true); setError(''); setStatus(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('livexa_kyc_status_v1');
      if (rpcError || !validStatus(data)) throw new Error('status');
      if (generation.current === token) setStatus(data);
    } catch { if (generation.current === token) setError('Unable to load verification status. Please retry.'); }
    finally { if (generation.current === token) { locked.current = false; setBusy(false); } }
  }
  useEffect(() => {
    ++generation.current; locked.current = false;
    setStatus(null); setError(''); setBusy(false); setDob(''); setName(''); setCountry('');
    if (!visible) return;
    void refresh();
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { ++generation.current; locked.current = false; setStatus(null); setDob(''); setName(''); setCountry(''); setBusy(false); onClose(); }
    });
    return () => { ++generation.current; locked.current = false; listener.subscription.unsubscribe(); };
  // onClose is supplied inline by Settings; changes to its identity must not reload the form.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const editable = status && ['not_submitted','review_required','rejected'].includes(status.status);
  async function submit() {
    if (locked.current || !editable) return;
    const date = new Date(dob + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== dob || date.getTime() > Date.now() || name.trim().length < 2 || name.trim().length > 150 || !/^[A-Z]{2}$/.test(country.trim().toUpperCase())) {
      Alert.alert('Check your details', 'Enter a valid date (YYYY-MM-DD), name and two-letter country code.'); return;
    }
    locked.current = true;
    const token = ++generation.current;
    setBusy(true); setError('');
    try {
      const { data, error: rpcError } = await supabase.rpc('livexa_kyc_submit_v1', { p_dob: dob, p_legal_name: name.trim(), p_country: country.trim().toUpperCase() });
      if (rpcError || !validStatus(data)) throw new Error('submit');
      if (generation.current === token) { setStatus(data); setDob(''); setName(''); setCountry(''); }
    } catch { if (generation.current === token) { setStatus(null); setError('Submission could not be confirmed. Refresh status before trying again.'); } }
    finally { if (generation.current === token) { locked.current = false; setBusy(false); } }
  }
  return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
    <SafeAreaView style={s.root}>
      <View style={s.header}><Pressable onPress={onClose} accessibilityLabel="Back" style={s.back}><Ionicons name="arrow-back" size={25} color="#fff" /></Pressable><Text style={s.heading}>Age & Identity Verification</Text></View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        <View style={s.panel}><Ionicons name="shield-checkmark-outline" size={34} color="#2DD4BF"/><Text style={s.title}>Verification center</Text><Text style={s.muted}>Local development only. Use fictional test details, not real identity information. Documents and payments are not enabled.</Text></View>
        {busy && <ActivityIndicator color="#2DD4BF" size="small" />}
        {!!error && <Text style={s.error}>{error}</Text>}
        {status && <View style={s.panel}><Text style={s.label}>Application status</Text><Text style={s.title}>{labels[status.status]}</Text>{status.revision !== undefined && <Text style={s.muted}>Revision {status.revision} · Declared age 18+: {status.declared_adult ? 'Yes' : 'No'}</Text>}<Text style={s.muted}>Identity verified: No</Text><Text style={s.muted}>Withdrawals: Disabled</Text>{status.status === 'reviewed' && <Text style={s.muted}>Manual declaration review is not proof of identity or age.</Text>}</View>}
        {visible && status?.revision !== undefined && <SyntheticDocumentPanel key={status.revision} revision={status.revision} canSubmit={status.status === 'pending'}/>}
        {!!editable && <View style={s.panel}><Text style={s.title}>{status?.status === 'not_submitted' ? 'Submit declaration' : 'Submit corrected declaration'}</Text><Text style={s.label}>Date of birth (YYYY-MM-DD)</Text><TextInput style={s.input} value={dob} onChangeText={setDob} placeholder="YYYY-MM-DD" placeholderTextColor="#8490A3" maxLength={10} autoCorrect={false} editable={!busy}/><Text style={s.label}>Legal name (test only)</Text><TextInput style={s.input} value={name} onChangeText={setName} placeholder="Synthetic Test User" placeholderTextColor="#8490A3" maxLength={150} autoCorrect={false} editable={!busy}/><Text style={s.label}>Country code (e.g. PK)</Text><TextInput style={s.input} value={country} onChangeText={setCountry} placeholder="PK" placeholderTextColor="#8490A3" autoCapitalize="characters" maxLength={2} autoCorrect={false} editable={!busy}/><Pressable disabled={busy} onPress={() => { void submit(); }} style={[s.primary, busy && s.disabled]}><Text style={s.primaryText}>Submit for review</Text></Pressable></View>}
        <Pressable disabled={busy} onPress={() => { void refresh(); }} style={[s.secondary, busy && s.disabled]}><Text style={s.label}>Refresh status</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}
const s = StyleSheet.create({ root:{flex:1,backgroundColor:'#080B12'},header:{minHeight:72,paddingTop:16,paddingHorizontal:16,flexDirection:'row',alignItems:'center',backgroundColor:'#141923',borderBottomWidth:1,borderBottomColor:'#252C38'},back:{padding:8},heading:{flex:1,color:'#fff',fontSize:18,fontWeight:'800',marginLeft:8},body:{padding:18,gap:16,paddingBottom:48},panel:{backgroundColor:'#141923',borderRadius:16,padding:18,gap:12,borderWidth:1,borderColor:'#252C38'},title:{color:'#F5F7FA',fontSize:20,fontWeight:'700'},muted:{color:'#A0A8B5',fontSize:14,lineHeight:21},label:{color:'#F5F7FA',fontSize:14,fontWeight:'600'},input:{borderWidth:1,borderColor:'#384252',backgroundColor:'#080B12',color:'#fff',borderRadius:10,padding:13,fontSize:16},primary:{backgroundColor:'#2DD4BF',borderRadius:10,padding:15,alignItems:'center',marginTop:8},primaryText:{color:'#080B12',fontSize:15,fontWeight:'800'},secondary:{borderWidth:1,borderColor:'#384252',borderRadius:10,padding:15,alignItems:'center'},disabled:{opacity:.5},error:{color:'#FCA5A5',fontSize:14}});
