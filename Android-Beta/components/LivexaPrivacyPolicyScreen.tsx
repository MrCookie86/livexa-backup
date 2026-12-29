import React from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// LIVEXA_PRIVACY_POLICY_V1

type Props = {
  visible: boolean;
  onClose: () => void;
};

const POLICY = [
    {
        "title":  "Introduction and Scope",
        "body":  "This Privacy Policy explains how LIVEXA collects, uses, stores and shares personal information in connection with its social networking, content creation, messaging, live streaming and virtual gifting services.\n\nThis document is a development draft. The responsible legal operator, effective date and official privacy contact will be confirmed before publication."
    },
    {
        "title":  "Age Requirements",
        "body":  "LIVEXA is intended exclusively for individuals aged 18 years or older.\n\nWe process age declarations and, where necessary, additional age or identity verification information to assess eligibility and protect the community.\n\nAn age declaration alone does not constitute independent identity verification."
    },
    {
        "title":  "Account and Profile Information",
        "body":  "We process information supplied when creating or managing an account, including email address, username, display name, profile photograph, biography, account preferences and authentication information.\n\nThis information supports account access, profile management, social connections, security and service administration."
    },
    {
        "title":  "User Content",
        "body":  "We process videos, photographs, stories, captions, comments, reactions and other content submitted through LIVEXA.\n\nContent visibility depends on the relevant account settings, feature permissions and intended audience.\n\nInformation deliberately shared publicly may be viewed, copied or redistributed by other users."
    },
    {
        "title":  "LIVE Streaming",
        "body":  "When users participate in LIVE broadcasts, we process audio, video, participant information, room activity, comments, reactions, virtual gifts and relevant connection information.\n\nThis processing supports Solo LIVE, Multi-Guest LIVE, Co-Hosting, PK Battles and related features.\n\nThe final LIVE recording, moderation recording and recording retention arrangements will be confirmed before publication of this Policy."
    },
    {
        "title":  "Messages and Communications",
        "body":  "We process messages, shared images, voice messages, conversation membership, delivery information and related communication activity to provide messaging services.\n\nPrivate communications are intended for authorised participants, subject to applicable security, safety, legal and operational requirements.\n\nWe do not represent private messaging as end-to-end encrypted unless that protection has been implemented and verified."
    },
    {
        "title":  "Device and Technical Information",
        "body":  "We may process IP addresses, device identifiers, operating system information, application versions, session identifiers, notification tokens, connection information and technical error records.\n\nThis information supports authentication, device management, fraud prevention, troubleshooting, service performance and platform security."
    },
    {
        "title":  "Device Permissions",
        "body":  "LIVEXA requests access to device capabilities when required for relevant features.\n\nCamera and microphone permissions support content creation and LIVE participation. Media permissions support authorised photo and video selection. Notification permissions support account and activity notifications.\n\nUsers can manage permissions through their device settings. Disabling permissions may limit associated features."
    },
    {
        "title":  "Activity and Recommendations",
        "body":  "We process viewing activity, watch duration, follows, likes, content interactions and other relevant engagement signals to recommend content and LIVE broadcasts.\n\nThese signals help improve discovery, personalise the user experience and assess service performance.\n\nRecommendation systems may use automated processing to determine the relevance and ordering of content."
    },
    {
        "title":  "Coins and Virtual Gifts",
        "body":  "We process coin balances, recharge records, gift transactions, transaction identifiers, recipient information, gifting activity and related financial records.\n\nThis information supports transaction processing, balance management, gift delivery, rankings, Gifter Levels, fraud prevention and financial reconciliation.\n\nPayment arrangements and applicable payment-provider disclosures will be confirmed before commercial activation."
    },
    {
        "title":  "Creator Earnings and Withdrawals",
        "body":  "Where creator monetisation features are available, we may process earnings records, eligibility information, withdrawal requests and information required for financial compliance.\n\nWithdrawal services are subject to eligibility, verification, applicable laws and supported payment providers.\n\nThe final payout-provider arrangements and related data processing disclosures will be confirmed before activation."
    },
    {
        "title":  "Age and Identity Verification",
        "body":  "Where verification is required, LIVEXA may process identity documents, age information, verification submissions and review outcomes.\n\nVerification information is used for eligibility, account integrity, fraud prevention and applicable compliance requirements.\n\nSubmitting information does not guarantee successful verification.\n\nAccess to verification information must be limited to authorised purposes and personnel."
    },
    {
        "title":  "How We Use Information",
        "body":  "Personal information is processed to provide and maintain services, authenticate accounts, deliver content, enable communications, process transactions, improve recommendations, investigate technical issues and protect users.\n\nInformation may also be processed to enforce platform policies, prevent abuse, respond to lawful requests and meet applicable legal obligations."
    },
    {
        "title":  "Legal Grounds for Processing",
        "body":  "Where applicable law requires a legal basis, processing may rely on performance of a contract, compliance with legal obligations, legitimate interests or valid consent.\n\nThe appropriate basis depends on the information, processing purpose and applicable jurisdiction.\n\nWhere processing relies on consent, users may withdraw that consent subject to applicable legal requirements."
    },
    {
        "title":  "Information Sharing",
        "body":  "Information may be shared with authorised service providers where necessary to deliver hosting, authentication, media streaming, storage, notifications, payments, security or other supported services.\n\nInformation may also be disclosed when legally required, to protect users, investigate unlawful activity or enforce legitimate legal rights.\n\nThe scope of disclosure must be appropriate to the relevant purpose."
    },
    {
        "title":  "Third-Party Services",
        "body":  "LIVEXA uses technical infrastructure that includes Supabase for authentication and data services and LiveKit for real-time media communication.\n\nAdditional hosting, notification, payment, advertising and verification providers may be used when corresponding services are activated.\n\nThe final production provider inventory and relevant privacy disclosures must be confirmed before publication."
    },
    {
        "title":  "Advertising and Promotional Services",
        "body":  "Where advertising or sponsored services are introduced, information may be processed to deliver campaigns, measure performance, verify eligible rewards and prevent abuse.\n\nAny advertising identifiers, tracking technologies, provider disclosures and applicable consent requirements must be assessed before these services are activated.\n\nThis section does not represent advertising services as currently available."
    },
    {
        "title":  "Data Security",
        "body":  "LIVEXA uses account authentication, session management, access controls and other security measures designed to protect personal information.\n\nNo electronic service can guarantee absolute security.\n\nUsers should protect their credentials, manage trusted devices and report suspected unauthorised access."
    },
    {
        "title":  "Data Retention",
        "body":  "Personal information should be retained only for purposes justified by service operation, security, financial reconciliation, dispute resolution and applicable legal requirements.\n\nDifferent information categories may require different retention periods.\n\nThe final retention schedule, backup deletion arrangements and applicable exceptions must be confirmed before publication."
    },
    {
        "title":  "Account Deletion and Privacy Rights",
        "body":  "Subject to applicable law, users may have rights to access, correct, delete or obtain copies of personal information, restrict certain processing or object to processing.\n\nAccount deletion may be subject to lawful retention requirements, including financial records, fraud prevention, legal obligations and unresolved disputes.\n\nThe operational account deletion process, request channels and response arrangements must be verified before launch."
    },
    {
        "title":  "International Data Transfers",
        "body":  "Depending on production infrastructure and service providers, personal information may be processed outside the country in which a user resides.\n\nWhere applicable, international transfers must comply with relevant data protection requirements and appropriate safeguards.\n\nProduction processing locations and transfer arrangements will be confirmed before publication."
    },
    {
        "title":  "Children\u0027s Privacy",
        "body":  "LIVEXA is not intended for individuals under 18 years of age.\n\nSuspected underage accounts may be investigated, restricted or terminated in accordance with applicable law and platform policies.\n\nInformation associated with underage accounts must be handled appropriately, including deletion where required, subject to lawful safeguarding and evidence preservation obligations."
    },
    {
        "title":  "Policy Updates and Contact",
        "body":  "This Privacy Policy may be updated to reflect changes in services, legal requirements, security practices and data processing arrangements.\n\nMaterial updates will be communicated where required. Users may be asked to acknowledge updated policies through the applicable acceptance process.\n\nThe official legal operator, privacy contact, effective date and designated privacy request channels will be added before final publication."
    }
];

export default function LivexaPrivacyPolicyScreen({
  visible,
  onClose,
}: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={s.back}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#F5F7FA"
            />
          </Pressable>

          <Text style={s.headerTitle}>
            Privacy Policy
          </Text>

          <View style={s.headerSpacer} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.content}
        >
          <View style={s.hero}>
            <View style={s.heroIcon}>
              <Ionicons
                name="shield-checkmark-outline"
                size={38}
                color="#19F45B"
              />
            </View>

            <Text style={s.brand}>LIVEXA</Text>

            <Text style={s.heroTitle}>
              Your privacy matters
            </Text>

            <Text style={s.version}>
              VERSION 1.0 - DRAFT
            </Text>

            <Text style={s.heroBody}>
              Understand how LIVEXA processes and protects
              personal information across its services.
            </Text>

            <Text style={s.heroBody}>
              This development draft covers account data,
              content, communications, LIVE activity,
              virtual gifts and privacy rights.
            </Text>

            <View style={s.ageBadge}>
              <Text style={s.ageText}>
                18+ COMMUNITY
              </Text>
            </View>
          </View>

          {POLICY.map((section, index) => (
            <View key={section.title} style={s.section}>
              <View style={s.sectionHeader}>
                <View style={s.numberBox}>
                  <Text style={s.number}>
                    {String(index + 1).padStart(2, '0')}
                  </Text>
                </View>

                <Text style={s.sectionTitle}>
                  {section.title}
                </Text>
              </View>

              <Text style={s.body}>
                {section.body}
              </Text>
            </View>
          ))}

          <View style={s.footer}>
            <Text style={s.footerBrand}>LIVEXA</Text>
            <Text style={s.footerText}>
              Connect. Create. Go LIVE.
            </Text>
            <Text style={s.footerNote}>
              Privacy. Security. Transparency.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B12',
    paddingTop: StatusBar.currentHeight ?? 0,
  },
  header: {
    height: 64,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  back: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 42,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  hero: {
    backgroundColor: '#141923',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(25,244,91,0.20)',
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
  },
  heroIcon: {
    width: 76,
    height: 76,
    borderRadius: 23,
    backgroundColor: 'rgba(25,244,91,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  brand: {
    color: '#19F45B',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 5,
  },
  heroTitle: {
    color: '#F5F7FA',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 12,
  },
  version: {
    color: '#929BA9',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 12,
  },
  heroBody: {
    color: '#B5BFCC',
    fontSize: 14,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 16,
  },
  ageBadge: {
    marginTop: 22,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(25,244,91,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(25,244,91,0.20)',
  },
  ageText: {
    color: '#19F45B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  section: {
    backgroundColor: '#141923',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
    padding: 17,
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  numberBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(25,244,91,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  number: {
    color: '#19F45B',
    fontSize: 13,
    fontWeight: '800',
  },
  sectionTitle: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
  body: {
    color: '#B5BFCC',
    fontSize: 14,
    lineHeight: 23,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  footerBrand: {
    color: '#19F45B',
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 5,
  },
  footerText: {
    color: '#F5F7FA',
    fontSize: 14,
    marginTop: 10,
  },
  footerNote: {
    color: '#929BA9',
    fontSize: 12,
    marginTop: 10,
  },
});
