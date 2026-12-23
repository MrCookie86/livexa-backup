import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Modal,Pressable,SafeAreaView,ScrollView,StyleSheet,Text,View,Platform,StatusBar,TextInput,KeyboardAvoidingView,Keyboard} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';

const exchangeStorageKey=(owner:string)=>
 'livexa:creator-exchange:v2:'+owner;
import {supabase} from '../supabaseClient';
const buckets=['pending','available','reserved','withdrawn','reversed'] as const;
type Bucket=typeof buckets[number];
type Entry={id:string;amount_minor:number;currency:string;status:string;created_at:string;provider?:string};
type RewardWallet={
 available_micros:string;
 credited_micros:string;
 reversed_micros:string;
 pending_micros:string;
 withdrawable_micros:string;
 converted_micros:string;
 converted_coins:string;
 convertible_coins:string;
 refund_debt_micros:string;
 coins_per_usd:number;
 reuse_enabled:boolean;
 withdrawal_enabled:boolean;
};

const moneyMicros=(value:string)=>{
 const n=value.padStart(7,'0');
 const whole=n.slice(0,-6);
 const fraction=n.slice(-6);
 return '$'+whole+'.'+fraction.slice(0,2)+fraction.slice(2).replace(/0+$/,'');
};

const validMicros=(value:unknown):value is string =>
 typeof value==='string' && /^\d+$/.test(value);

type Snapshot={reward:RewardWallet;balances:Record<Bucket,number>;requests:Entry[];transactions:Entry[];providers:{provider:string;enabled:boolean}[];kyc:string};
const money=(n:number)=>`${n<0?'-':''}$${Math.floor(Math.abs(n)/100)}.${String(Math.abs(n)%100).padStart(2,'0')}`;
function entries(v:unknown): v is Entry[]{return Array.isArray(v)&&v.every(x=>x&&typeof x.id==='string'&&Number.isSafeInteger(x.amount_minor)&&x.amount_minor>0&&x.currency==='USD'&&typeof x.status==='string'&&typeof x.created_at==='string'&&Number.isFinite(Date.parse(x.created_at)));}
export default function LivexaCreatorFinanceScreen({visible,onClose}:{visible:boolean;onClose:()=>void}){
 const [data,setData]=useState<Snapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const generation=useRef(0),locked=useRef(false);

 const [exchangeOpen,setExchangeOpen]=useState(false);
 const [coinInput,setCoinInput]=useState('');
 const [exchangeBusy,setExchangeBusy]=useState(false);
 const [exchangeError,setExchangeError]=useState('');
 const [exchangeSuccess,setExchangeSuccess]=useState('');
 const [retryPending,setRetryPending]=useState(false);

 const exchangeLock=useRef(false);
 const walletOwner=useRef<string|null>(null);
 const requestRef=useRef<{
   owner:string;
   amount:number;
   key:string;
 }|null>(null);

 const maxCoins=data
   ? Math.min(
       Number(data.reward.convertible_coins),
       Number.MAX_SAFE_INTEGER
     )
   : 0;

 const selectedCoins=Number(coinInput);

 const validExchange=
   /^\d+$/.test(coinInput) &&
   Number.isSafeInteger(selectedCoins) &&
   selectedCoins>0 &&
   (
     selectedCoins<=maxCoins ||
     (
       retryPending &&
       requestRef.current?.amount===selectedCoins
     )
   );

 const exchangeCost=validExchange
   ? '$'+Math.floor(selectedCoins/100)+'.'+
     String(selectedCoins%100).padStart(2,'0')
   : '$0.00';

 async function openExchange(){
   if(!data?.reward.reuse_enabled || exchangeLock.current)return;

   setExchangeError('');
   setExchangeSuccess('');

   const owner=walletOwner.current;

   if(!owner)return;

   exchangeLock.current=true;
   const token=generation.current;

   try{
     const stored=await AsyncStorage.getItem(
       exchangeStorageKey(owner)
     );

     if(token!==generation.current ||
        walletOwner.current!==owner)return;

     if(stored){
       const saved=JSON.parse(stored);

       if(saved.owner!==owner ||
          !Number.isSafeInteger(saved.amount) ||
          saved.amount<=0 ||
          typeof saved.key!=='string' ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(saved.key)){
         throw Error('invalid stored exchange');
       }

       requestRef.current=saved;
     }
   }catch{
     if(token===generation.current){
       setExchangeSuccess(
         'Unable to recover exchange request. Please retry.'
       );
     }
     return;
   }finally{
     exchangeLock.current=false;
   }

   if(requestRef.current){
     setCoinInput(String(requestRef.current.amount));
     setRetryPending(true);
   }else{
     setCoinInput('');
     setRetryPending(false);
   }

   setExchangeOpen(true);
 }

 function closeExchange(){
   if(exchangeLock.current)return;
   Keyboard.dismiss();
   setExchangeOpen(false);
 }

 async function confirmExchange(){
   if(exchangeLock.current ||
      !validExchange ||
      !data?.reward.reuse_enabled)return;

   exchangeLock.current=true;
   setExchangeBusy(true);
   setExchangeError('');
   Keyboard.dismiss();

   const token=generation.current;

   try{
     const auth=await supabase.auth.getUser();
     const owner=auth.data.user?.id;

     if(auth.error ||
        !owner ||
        owner!==walletOwner.current ||
        token!==generation.current){
       throw Error('auth');
     }

     if(!requestRef.current){
       requestRef.current={
         owner,
         amount:selectedCoins,
         key:Crypto.randomUUID()
       };
     }

     const request=requestRef.current;

     if(request.owner!==owner ||
        request.amount!==selectedCoins){
       throw Error('request mismatch');
     }

     await AsyncStorage.setItem(
       exchangeStorageKey(owner),
       JSON.stringify(request)
     );

     if(token!==generation.current ||
        walletOwner.current!==owner){
       throw Error('auth changed');
     }

     setRetryPending(true);

     const response=await supabase.rpc(
       'livexa_convert_creator_rewards_v2',
       {
         p_coin_amount:request.amount,
         p_idempotency_key:request.key
       }
     );

     if(response.error){
       if(response.error.code==='P0001' &&
          response.error.message==='Insufficient creator earnings'){
         await AsyncStorage.removeItem(
           exchangeStorageKey(owner)
         );

         requestRef.current=null;
         setRetryPending(false);
         setExchangeError('Insufficient available earnings.');
         return;
       }

       throw response.error;
     }

     const result=response.data;

     if(!result ||
        typeof result.conversion_id!=='string' ||
        result.converted_coins!==String(request.amount) ||
        !validMicros(result.converted_micros) ||
        !validMicros(result.remaining_earnings_micros) ||
        !validMicros(result.coin_balance) ||
        typeof result.duplicate_request!=='boolean' ||
        result.withdrawal_eligible!==false){
       throw Error('invalid conversion result');
     }

     const after=await supabase.auth.getUser();

     if(after.error ||
        after.data.user?.id!==owner ||
        token!==generation.current){
       throw Error('auth changed');
     }

     await AsyncStorage.removeItem(
       exchangeStorageKey(owner)
     );

     if(token!==generation.current)return;

     requestRef.current=null;
     setRetryPending(false);
     setExchangeOpen(false);
     setCoinInput('');
     setExchangeSuccess(
       request.amount.toLocaleString()+' coins added to your wallet.'
     );

     await refresh();

   }catch{
     if(token===generation.current){
       setExchangeError(
         requestRef.current
           ? 'Unable to confirm exchange. Retry the same request.'
           : 'Unable to start exchange. Please retry.'
       );
     }
   }finally{
     exchangeLock.current=false;
     setExchangeBusy(false);
   }
 }
 async function refresh(){
  if(locked.current)return; locked.current=true; const token=++generation.current; setData(null);setError('');setBusy(true);
  try{
   const before=await supabase.auth.getUser(); if(before.error||!before.data.user)throw Error('auth');
   const [reward,e,w,p,k]=await Promise.all([supabase.rpc("livexa_creator_reward_wallet_v2"),supabase.rpc('livexa_creator_earnings_v1'),supabase.rpc('livexa_withdrawal_status_v1'),supabase.rpc('livexa_payout_status_v1'),supabase.rpc('livexa_kyc_status_v1')]);
   const after=await supabase.auth.getUser(); if(after.error||after.data.user?.id!==before.data.user.id)throw Error('auth changed');
   if(e.error||w.error||p.error||k.error||reward.error)throw Error('rpc');
   const a=e.data,b=w.data,c=p.data,d=k.data;
   const rw=reward.data;
   if (!rw || rw.currency!=='USD' || rw.unit!=='micros' ||
       !validMicros(rw.available_micros) ||
       !validMicros(rw.credited_micros) ||
       !validMicros(rw.reversed_micros) ||
       !validMicros(rw.pending_micros) ||
       rw.withdrawable_micros!=='0' ||
       rw.withdrawal_enabled!==false ||
       !validMicros(rw.converted_micros) ||
       !validMicros(rw.converted_coins) ||
       !validMicros(rw.convertible_coins) ||
       !validMicros(rw.refund_debt_micros) ||
       rw.coins_per_usd!==100 ||
       typeof rw.reuse_enabled!=='boolean') throw Error('invalid reward wallet');
   if(!a||a.currency!=='USD'||a.unit!=='minor'||a.accrual_enabled!==false||a.payouts_enabled!==false||!a.balances||!buckets.every(x=>Number.isSafeInteger(a.balances[x]))||!b||b.enabled!==false||!entries(b.requests)||!c||c.enabled!==false||!entries(c.transactions)||!Array.isArray(c.providers)||!c.providers.every((x:any)=>x&&typeof x.provider==='string'&&x.enabled===false)||!d||typeof d.status!=='string'||d.identity_verified!==false||d.payout_enabled!==false)throw Error('unexpected state');
   if(token===generation.current){
    walletOwner.current=before.data.user.id;

    if(requestRef.current &&
       requestRef.current.owner!==walletOwner.current){
      requestRef.current=null;
      setRetryPending(false);
    }

    setData({reward:rw,balances:a.balances,requests:b.requests,transactions:c.transactions,providers:c.providers,kyc:d.status});
   }
  }catch{if(token===generation.current)setError('Unable to load financial information. Please retry.');}
  finally{if(token===generation.current){locked.current=false;setBusy(false);}}
 }
 useEffect(()=>{++generation.current;locked.current=false;setData(null);setError('');setBusy(false);setExchangeOpen(false);setExchangeSuccess('');setExchangeError('');if(!visible)return;void refresh();const {data:listener}=supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'||event==='SIGNED_IN'){++generation.current;locked.current=false;setData(null);setBusy(false);onClose();}});return()=>{++generation.current;locked.current=false;listener.subscription.unsubscribe();};},[visible]);
 const history=(title:string,rows:Entry[])=><View style={s.card}><Text style={s.heading}>{title}</Text>{rows.length===0?<Text style={s.muted}>No records yet.</Text>:rows.map(r=><View key={r.id} style={s.line}><View style={{flex:1}}><Text style={s.body}>{r.status.replace(/_/g,' ')}</Text><Text style={s.muted}>{new Date(r.created_at).toLocaleDateString()}</Text></View><Text style={s.body}>{money(r.amount_minor)}</Text></View>)}</View>;
 return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>exchangeOpen?closeExchange():!exchangeLock.current&&onClose()}><SafeAreaView style={[
    s.root,
    Platform.OS === 'android' ? {
        paddingTop: Math.max(12, StatusBar.currentHeight ?? 24),
        paddingBottom: 52
    } : null
]}><View style={s.header}><Pressable onPress={onClose} disabled={exchangeBusy} accessibilityLabel="Back"><Ionicons name="arrow-back" size={25} color="#fff"/></Pressable><Text style={s.heading}>Creator Earnings</Text><Pressable onPress={()=>void refresh()} disabled={busy||exchangeBusy} accessibilityLabel="Refresh"><Ionicons name="refresh" size={23} color="#fff"/></Pressable></View><ScrollView contentContainerStyle={s.content}>{busy&&<ActivityIndicator color="#E9BD75"/>}{error!==''&&<View style={s.card}><Text style={s.body}>{error}</Text><Pressable onPress={()=>void refresh()} style={s.retry}><Text style={s.body}>Retry</Text></Pressable></View>}{data&&<><View style={s.hero}><Text style={s.muted}>Available LIVE earnings · USD</Text><Text style={s.amount}>{moneyMicros(data.reward.available_micros)}</Text><View style={s.exchangeActions}>
  <Pressable
    onPress={()=>void openExchange()}
    disabled={!data.reward.reuse_enabled}
    accessibilityRole="button"
    accessibilityLabel="Exchange earnings for coins"
    accessibilityState={{disabled:!data.reward.reuse_enabled}}
    style={s.actionItem}>
    <View style={[
      s.exchangeIcon,
      !data.reward.reuse_enabled && {opacity:0.45}
    ]}>
      <Ionicons name="swap-horizontal" size={23} color="#59E3A5"/>
    </View>
    <Text style={s.exchangeLabel}>Exchange</Text>
  </Pressable>

  <Pressable
    disabled
    accessibilityRole="button"
    accessibilityState={{disabled:true}}
    style={s.actionItem}>
    <View style={s.withdrawIcon}>
      <Ionicons name="wallet-outline" size={21} color="#777E89"/>
    </View>
    <Text style={s.withdrawLabel}>Withdraw</Text>
  </Pressable>
</View>

{exchangeSuccess!=='' &&
  <Text style={s.successText}>{exchangeSuccess}</Text>}

<Text style={s.muted}>
  {data.reward.reuse_enabled
    ? 'Exchange rewards for gifting coins.'
    : 'Exchange currently unavailable.'}
</Text></View><View style={s.card}>
  <View style={s.line}>
    <Text style={s.body}>Pending LIVE earnings</Text>
    <Text style={s.body}>{moneyMicros(data.reward.pending_micros)}</Text>
  </View>
  <View style={s.line}>
    <Text style={s.body}>Total LIVE rewards</Text>
    <Text style={s.body}>{moneyMicros(data.reward.credited_micros)}</Text>
  </View>
  <View style={s.line}>
    <Text style={s.body}>Refund adjustments</Text>
    <Text style={s.body}>{moneyMicros(data.reward.reversed_micros)}</Text>
  </View>
  <View style={s.line}>
    <Text style={s.body}>Converted earnings</Text>
    <Text style={s.body}>
      {moneyMicros(data.reward.converted_micros)}
    </Text>
  </View>
  {data.reward.refund_debt_micros!=='0' &&
    <View style={s.line}>
      <Text style={s.body}>Refund debt</Text>
      <Text style={s.body}>
        {moneyMicros(data.reward.refund_debt_micros)}
      </Text>
    </View>}
  <View style={s.line}>
    <Text style={s.body}>Withdrawable balance</Text>
    <Text style={s.body}>{moneyMicros(data.reward.withdrawable_micros)}</Text>
  </View>
</View>
<View style={s.card}>
<Text style={s.heading}>Withdrawal balances</Text>{buckets.filter(x=>x!=='available').map(x=><View key={x} style={s.line}><Text style={s.body}>{x.charAt(0).toUpperCase()+x.slice(1)}</Text><Text style={s.body}>{money(data.balances[x])}</Text></View>)}</View><View style={s.card}><Text style={s.heading}>Withdrawal</Text><Pressable disabled accessibilityRole="button" accessibilityState={{disabled:true}} style={s.disabled}><Text style={s.muted}>Withdraw unavailable</Text></Pressable><Text style={s.body}>Identity declaration: {data.kyc.replace(/_/g,' ')}</Text><Text style={s.muted}>Identity not verified. Payment execution disabled.</Text></View><View style={s.card}><Text style={s.heading}>Payment providers</Text>{data.providers.length===0?<Text style={s.muted}>No providers configured.</Text>:data.providers.map(p=><View key={p.provider} style={s.line}><Text style={s.body}>{p.provider==='payoneer'?'Payoneer':p.provider}</Text><Text style={s.muted}>Disabled</Text></View>)}</View>{history('Withdrawal history',data.requests)}{history('Payout history',data.transactions)}</>}</ScrollView>

{exchangeOpen && data &&
  <KeyboardAvoidingView
    style={s.exchangeOverlay}
    behavior={Platform.OS==='ios'?'padding':'height'}>

    <Pressable
      style={s.exchangeBackdrop}
      onPress={closeExchange}
      accessibilityLabel="Close exchange"/>

    <View style={s.exchangeSheet}>

      <View style={s.sheetHandle}/>

      <View style={s.sheetHeader}>
        <Text style={s.sheetTitle}>Exchange for Coins</Text>

        <Pressable
          disabled={exchangeBusy}
          onPress={closeExchange}
          hitSlop={10}
          accessibilityLabel="Close">
          <Ionicons name="close" size={22} color="#A0A8B5"/>
        </Pressable>
      </View>

      <Text style={s.sheetAvailable}>
        Available: {moneyMicros(data.reward.available_micros)}
      </Text>

      <View style={s.coinField}>
        <Ionicons name="logo-bitcoin" size={22} color="#E9BD75"/>

        <TextInput
          value={coinInput}
          onChangeText={value=>{
            setCoinInput(value.replace(/\D/g,''));
            setExchangeError('');
          }}
          editable={!exchangeBusy&&!retryPending}
          keyboardType="number-pad"
          maxLength={16}
          placeholder="Coin amount"
          placeholderTextColor="#727B89"
          style={s.coinInput}/>

        <Pressable
          disabled={exchangeBusy||retryPending||maxCoins<1}
          onPress={()=>setCoinInput(String(maxCoins))}>
          <Text style={s.maxText}>MAX</Text>
        </Pressable>
      </View>

      <View style={s.sheetSummary}>
        <Text style={s.muted}>Exchange amount</Text>
        <Text style={s.sheetCost}>{exchangeCost}</Text>
      </View>

      {exchangeError!=='' &&
        <Text style={s.exchangeError}>{exchangeError}</Text>}

      <Pressable
        disabled={!validExchange||exchangeBusy}
        onPress={()=>void confirmExchange()}
        style={[
          s.confirmExchange,
          (!validExchange||exchangeBusy)&&{opacity:0.45}
        ]}>

        {exchangeBusy
          ? <ActivityIndicator color="#FFFFFF"/>
          : <Text style={s.confirmText}>
              {retryPending?'Retry Exchange':'Exchange'}
            </Text>}
      </Pressable>

      <Text style={s.exchangeRate}>
        $1 = 100 Coins
      </Text>

    </View>
  </KeyboardAvoidingView>}

</SafeAreaView></Modal>;
}
const s=StyleSheet.create({

 exchangeActions:{
   flexDirection:'row',
   justifyContent:'center',
   gap:32,
   marginTop:8,
   marginBottom:10
 },
 actionItem:{
   alignItems:'center',
   minWidth:62
 },
 exchangeIcon:{
   width:46,
   height:46,
   borderRadius:23,
   backgroundColor:'#123C2C',
   borderWidth:1,
   borderColor:'#28664D',
   alignItems:'center',
   justifyContent:'center'
 },
 withdrawIcon:{
   width:46,
   height:46,
   borderRadius:23,
   backgroundColor:'#30323C',
   alignItems:'center',
   justifyContent:'center'
 },
 exchangeLabel:{
   color:'#E8F5EE',
   fontSize:12,
   fontWeight:'600',
   marginTop:6
 },
 withdrawLabel:{
   color:'#858C98',
   fontSize:12,
   marginTop:6
 },
 successText:{
   color:'#59E3A5',
   fontSize:12,
   textAlign:'center',
   marginBottom:6
 },
 exchangeOverlay:{
   position:'absolute',top:0,right:0,bottom:0,left:0,
   justifyContent:'flex-end',
   zIndex:100
 },
 exchangeBackdrop:{
   position:'absolute',top:0,right:0,bottom:0,left:0,
   backgroundColor:'rgba(0,0,0,0.60)'
 },
 exchangeSheet:{
   backgroundColor:'#171C25',
   borderTopLeftRadius:24,
   borderTopRightRadius:24,
   borderTopWidth:1,
   borderColor:'#303947',
   paddingHorizontal:20,
   paddingTop:9,
   paddingBottom:Platform.OS==='android'?48:24
 },
 sheetHandle:{
   width:30,
   height:4,
   borderRadius:2,
   backgroundColor:'#59616D',
   alignSelf:'center',
   marginBottom:12
 },
 sheetHeader:{
   flexDirection:'row',
   alignItems:'center',
   justifyContent:'space-between'
 },
 sheetTitle:{
   color:'#FFFFFF',
   fontSize:17,
   fontWeight:'700'
 },
 sheetAvailable:{
   color:'#A0A8B5',
   fontSize:12,
   marginTop:6,
   marginBottom:12
 },
 coinField:{
   flexDirection:'row',
   alignItems:'center',
   backgroundColor:'#232A35',
   borderWidth:1,
   borderColor:'#343E4B',
   borderRadius:12,
   paddingHorizontal:12,
   height:48,
   gap:10
 },
 coinInput:{
   flex:1,
   color:'#FFFFFF',
   fontSize:17,
   fontWeight:'600',
   paddingVertical:0
 },
 maxText:{
   color:'#59E3A5',
   fontSize:12,
   fontWeight:'700'
 },
 sheetSummary:{
   flexDirection:'row',
   alignItems:'center',
   justifyContent:'space-between',
   marginVertical:8
 },
 sheetCost:{
   color:'#FFFFFF',
   fontSize:15,
   fontWeight:'600'
 },
 confirmExchange:{
   height:42,
   borderRadius:11,
   backgroundColor:'#168B50',
   alignItems:'center',
   justifyContent:'center'
 },
 confirmText:{
   color:'#FFFFFF',
   fontSize:14,
   fontWeight:'700'
 },
 exchangeRate:{
   color:'#8993A1',
   fontSize:11,
   textAlign:'center',
   marginTop:8
 },
 exchangeError:{
   color:'#FF8B8B',
   fontSize:12,
   marginBottom:8
 },

 root:{flex:1,backgroundColor:'#080B12'},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:20,borderBottomWidth:1,borderBottomColor:'#252C38'},heading:{fontSize:17,fontWeight:'700',color:'#fff'},content:{padding:16,paddingBottom:40},card:{backgroundColor:'#141923',borderRadius:16,padding:16,marginBottom:14},hero:{backgroundColor:'#222332',borderWidth:1,borderColor:'#655438',borderRadius:20,padding:22,marginBottom:14},amount:{fontSize:40,color:'#E9BD75',fontWeight:'800',marginVertical:10},body:{color:'#F5F7FA',fontSize:15},muted:{color:'#A0A8B5',fontSize:13,marginVertical:4},line:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#252C38'},disabled:{backgroundColor:'#292D35',padding:14,borderRadius:12,alignItems:'center',marginVertical:12},retry:{padding:12,alignItems:'center'}});
