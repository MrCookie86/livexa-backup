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

// LIVEXA_TERMS_CONDITIONS_V1

type Props = {
  visible: boolean;
  onClose: () => void;
};

const POLICY = [
    {
        "title":  "Introduction and Acceptance",
        "body":  "These Terms \u0026 Conditions govern access to and use of LIVEXA, including its mobile applications, websites, live streaming services, social networking features, content creation tools and virtual gifting services.\n\nBy accepting these Terms and using LIVEXA, you agree to comply with these Terms, our Community Guidelines and any applicable additional service terms. Our Privacy Policy explains how personal information is processed.\n\nThe legal operator and effective date will be confirmed before publication."
    },
    {
        "title":  "Eligibility and Age Requirements",
        "body":  "LIVEXA is exclusively intended for individuals aged 18 years or older who have the legal capacity to enter into a binding agreement.\n\nUsers must provide accurate age and account information. LIVEXA may require additional verification to establish eligibility for particular services.\n\nAccounts belonging to underage individuals may be restricted or terminated."
    },
    {
        "title":  "Account Registration and Security",
        "body":  "Users are responsible for providing accurate registration information, maintaining the confidentiality of their credentials and taking reasonable precautions to protect their accounts.\n\nSelling accounts, sharing credentials for unauthorised purposes, impersonation and fraudulent registration are prohibited.\n\nSuspected unauthorised access should be reported promptly."
    },
    {
        "title":  "Permission to Use LIVEXA",
        "body":  "LIVEXA grants eligible users limited, personal and non-exclusive permission to access its services in accordance with these Terms.\n\nUsers must not unlawfully reproduce, distribute, reverse engineer, exploit or interfere with LIVEXA\u0027s software, infrastructure or services, except where applicable law permits such activity."
    },
    {
        "title":  "Platform Services",
        "body":  "LIVEXA may provide short-form videos, photographs, stories, private messaging, social connections, LIVE broadcasts, Multi-Guest sessions, Co-Hosting, PK Battles, virtual gifts and related services.\n\nFeature availability may depend on location, account eligibility, device compatibility, technical limitations and applicable laws.\n\nLIVEXA may introduce, modify, suspend or discontinue features where reasonably necessary."
    },
    {
        "title":  "User-Generated Content",
        "body":  "Users remain responsible for the content they upload, publish, broadcast or distribute through LIVEXA.\n\nUsers must have the necessary ownership, permissions and legal rights to share their content.\n\nContent must comply with applicable laws, these Terms and the Community Guidelines."
    },
    {
        "title":  "Content Ownership and Licence",
        "body":  "Users retain ownership of their original content.\n\nBy submitting content to LIVEXA, users grant LIVEXA a non-exclusive, worldwide, royalty-free licence to host, store, reproduce, format, transmit and display that content as reasonably necessary to operate, secure and provide its services.\n\nUse of content must respect applicable privacy settings and legal requirements.\n\nThe licence ends when the relevant content is deleted, except where continued retention is reasonably necessary for lawful obligations, security, backups or previously authorised sharing."
    },
    {
        "title":  "Intellectual Property",
        "body":  "LIVEXA\u0027s branding, software, interface, original gift designs, graphics and other proprietary materials are protected by applicable intellectual property laws.\n\nUsers must not use LIVEXA\u0027s intellectual property without appropriate permission.\n\nThird-party music, videos, trademarks and other protected materials remain subject to their respective ownership and licensing requirements."
    },
    {
        "title":  "Music and Audio Content",
        "body":  "Users must possess the necessary rights to upload, perform or distribute music and audio through LIVEXA.\n\nAvailability of audio within the platform does not automatically grant permission for commercial use or distribution outside LIVEXA.\n\nUnauthorised copyrighted material may be removed or restricted."
    },
    {
        "title":  "Prohibited Activities",
        "body":  "Users must not engage in:\n\n- Fraud, scams or impersonation.\n- Harassment, threats or discriminatory conduct.\n- Sexual exploitation or prohibited explicit content.\n- Child abuse, grooming or exploitation.\n- Illegal transactions or money laundering.\n- Unauthorised gambling or wagering.\n- Artificial engagement or ranking manipulation.\n- Account theft or security circumvention.\n- Unauthorised collection of personal information.\n- Exploitation of software vulnerabilities.\n\nAdditional restrictions are described in the Community Guidelines."
    },
    {
        "title":  "LIVE Streaming",
        "body":  "LIVE hosts, guests and viewers must comply with platform safety requirements and applicable laws.\n\nHosts are responsible for their own conduct and must use available moderation controls responsibly.\n\nLIVEXA may restrict or terminate broadcasts involving suspected violations, technical risks or serious safety concerns.\n\nAccess to LIVE streaming is subject to account eligibility and applicable platform requirements."
    },
    {
        "title":  "Multi-Guest and Co-Hosting",
        "body":  "Participation in collaborative LIVE sessions must be voluntary.\n\nHosts and authorised moderators must exercise guest management permissions responsibly.\n\nHarassment, unauthorised recording, coercion, abusive moderation and deliberate disruption of collaborative broadcasts are prohibited."
    },
    {
        "title":  "PK Battles and Competitive Features",
        "body":  "PK Battles are entertainment features intended to encourage friendly competition and community engagement.\n\nUsers must not manipulate scores, organise fraudulent gifting, conduct unauthorised wagering or pressure participants into dangerous, degrading or unlawful activities.\n\nBattle results do not create an automatic entitlement to monetary prizes."
    },
    {
        "title":  "Virtual Coins",
        "body":  "Coins are digital units intended for authorised use within LIVEXA.\n\nCoins may be acquired through approved purchase methods or other officially authorised programmes, where available.\n\nPurchasing Coins is voluntary.\n\nCoins are not legal tender, bank deposits, investment products or cryptocurrency. Purchased Coins cannot ordinarily be redeemed for cash by purchasers or traded outside authorised platform functions."
    },
    {
        "title":  "Coin Purchases and Recharge",
        "body":  "Coins may be purchased through authorised LIVEXA recharge services or supported application stores, subject to regional availability and applicable payment rules.\n\nThe applicable price, quantity and currency will be presented before purchase.\n\nUsers must not obtain Coins through unauthorised sellers, fraudulent payment methods or compromised accounts.\n\nAdditional charges imposed by payment providers may apply."
    },
    {
        "title":  "Virtual Gifts",
        "body":  "Virtual Gifts are digital entertainment items that allow users to express appreciation and interact with creators.\n\nThe required Coin amount will be displayed before a Gift is sent.\n\nSending Gifts is voluntary. Users must not be pressured, threatened or deceived into gifting.\n\nGift transactions may contribute to creator earnings calculations, engagement statistics, rankings and other eligible platform features.\n\nSending a Gift does not establish a personal relationship, ownership interest or entitlement to services from a creator."
    },
    {
        "title":  "Gift Gallery, Gifter Levels and Rankings",
        "body":  "LIVEXA may recognise eligible gifting activity through Gifter Levels, Gift Gallery achievements, rankings, premium entrances and other digital benefits.\n\nThese features are intended for entertainment and recognition.\n\nThey do not constitute investments or guarantees of financial returns.\n\nFraudulent or incorrectly credited achievements may be corrected following appropriate review."
    },
    {
        "title":  "Creator Earnings",
        "body":  "Eligible creators may receive earnings calculated under LIVEXA\u0027s applicable monetisation arrangements.\n\nCreator earnings are separate from purchased Coin balances.\n\nEarnings may depend on eligible transactions, applicable revenue-sharing arrangements, verification requirements, transaction adjustments and compliance with platform policies.\n\nLIVEXA does not guarantee any minimum income or financial return.\n\nApplicable rates and eligibility requirements must be disclosed before commercial activation."
    },
    {
        "title":  "Withdrawals and Financial Verification",
        "body":  "Where withdrawals are available, creators must satisfy applicable identity verification, account security, financial compliance and payout-provider requirements.\n\nWithdrawals may be subject to minimum thresholds, processing periods, applicable fees and regional restrictions disclosed through the relevant service.\n\nPayments may be temporarily withheld where reasonably necessary to investigate suspected fraud, chargebacks, unlawful activity or transaction discrepancies.\n\nFinal payout arrangements will be established before withdrawal services are activated."
    },
    {
        "title":  "Refunds and Payment Disputes",
        "body":  "Completed purchases and consumed virtual items are generally not eligible for discretionary refunds, except where applicable law, payment-provider rules or application-store policies provide otherwise.\n\nUnauthorised transactions, duplicate charges, failed deliveries and other legitimate payment disputes may be reviewed through the applicable support process.\n\nNothing in these Terms limits mandatory consumer refund or cancellation rights."
    },
    {
        "title":  "Fraudulent Transactions and Balance Corrections",
        "body":  "LIVEXA may investigate suspicious payments, chargebacks, fraudulent gifting, unauthorised recharges and artificial financial activity.\n\nIncorrectly credited balances, earnings or achievements may be corrected on a documented and proportionate basis.\n\nFinancial restrictions and adjustments must comply with applicable law and relevant payment arrangements."
    },
    {
        "title":  "Advertising and Reward Programmes",
        "body":  "LIVEXA may introduce advertising, sponsored campaigns, promotional rewards and other optional programmes.\n\nParticipation may be subject to separate eligibility requirements and programme-specific terms.\n\nAutomated participation, fraudulent reward claims and manipulation of advertising systems are prohibited.\n\nNo reward programme is guaranteed to be available or to provide cash-convertible benefits unless expressly authorised under its applicable terms."
    },
    {
        "title":  "Privacy and Personal Information",
        "body":  "Personal information is processed in accordance with LIVEXA\u0027s Privacy Policy and applicable data protection requirements.\n\nUsers must respect the privacy of other individuals and must not unlawfully disclose confidential information, identity documents, private communications or sensitive personal information."
    },
    {
        "title":  "Community Safety and Moderation",
        "body":  "LIVEXA may review reported content and relevant account activity to address suspected policy violations, unlawful conduct and safety risks.\n\nModeration measures may include content removal, feature restrictions, warnings, LIVE termination and account suspension.\n\nEnforcement decisions should consider the nature, severity and circumstances of the violation."
    },
    {
        "title":  "Account Suspension and Termination",
        "body":  "LIVEXA may restrict or terminate access where a user seriously or repeatedly violates these Terms, applicable laws or the Community Guidelines.\n\nImmediate restrictions may be necessary to protect users, prevent fraud or address urgent security risks.\n\nUsers must not create alternative accounts to evade enforcement actions.\n\nEligible financial balances will be handled in accordance with applicable law and relevant financial terms."
    },
    {
        "title":  "Appeals and Complaints",
        "body":  "Users may request a review of eligible enforcement decisions through LIVEXA\u0027s designated support and appeal channels.\n\nSubmitting an appeal does not guarantee restoration of an account or restricted feature.\n\nOfficial complaint and appeal procedures will be confirmed before launch."
    },
    {
        "title":  "Account Deletion",
        "body":  "Users may request account deletion through the designated account management or support process.\n\nDeletion and retention of associated information are governed by the Privacy Policy and applicable laws.\n\nUsers should review outstanding financial transactions and eligible balances before requesting permanent deletion."
    },
    {
        "title":  "Third-Party Services",
        "body":  "Certain LIVEXA features may rely on third-party hosting, streaming, authentication, payment, notification or other service providers.\n\nAdditional third-party terms may apply when users access those services.\n\nLIVEXA remains responsible for its own obligations under applicable law."
    },
    {
        "title":  "Service Availability",
        "body":  "LIVEXA aims to provide reliable services but cannot guarantee uninterrupted availability, error-free operation or compatibility with every device or network.\n\nMaintenance, connectivity issues, infrastructure failures and security incidents may temporarily affect service availability.\n\nMandatory consumer rights remain unaffected."
    },
    {
        "title":  "Limitation of Liability",
        "body":  "To the extent permitted by applicable law, LIVEXA is not responsible for losses arising solely from unauthorised user conduct, circumstances beyond its reasonable control or misuse of the platform.\n\nNothing in these Terms excludes liability that cannot lawfully be excluded, including applicable liability for fraud, negligence or mandatory consumer protections.\n\nFinal jurisdiction-specific liability provisions will be established before publication."
    },
    {
        "title":  "Taxes and Legal Compliance",
        "body":  "Users and creators are responsible for complying with applicable legal and tax obligations arising from their activities and earnings.\n\nLIVEXA may collect, report or withhold information or amounts where legally required."
    },
    {
        "title":  "Governing Law and Dispute Resolution",
        "body":  "These Terms will be governed by the applicable legal framework identified in the final published version.\n\nUsers retain any mandatory consumer protections available under applicable local law.\n\nThe responsible legal entity, governing jurisdiction and dispute resolution arrangements will be confirmed before launch."
    },
    {
        "title":  "Changes to These Terms",
        "body":  "LIVEXA may update these Terms to reflect changes in services, legal requirements, safety practices and commercial arrangements.\n\nMaterial changes will be communicated where required.\n\nUsers may be required to accept updated Terms before continuing to access relevant services."
    },
    {
        "title":  "Contact Information",
        "body":  "Official legal, customer support, financial dispute and privacy contact details will be provided before publication."
    }
];

export default function LivexaTermsConditionsScreen({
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
            Terms &amp; Conditions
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
              Our platform. Your responsibilities.
            </Text>

            <Text style={s.version}>
              VERSION 1.0 - DRAFT
            </Text>

            <Text style={s.heroBody}>
              Understand the rules and responsibilities
              that apply when using LIVEXA.
            </Text>

            <Text style={s.heroBody}>
              These development draft terms cover accounts,
              content, LIVE streaming, virtual gifts,
              creator earnings and platform responsibilities.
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
              Fairness. Safety. Responsibility.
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
