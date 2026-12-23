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

// LIVEXA_COMMUNITY_GUIDELINES_V1

type Props = {
  visible: boolean;
  onClose: () => void;
};

const GUIDELINES = [
  {
    title: 'Age Requirements',
    body: `LIVEXA is exclusively intended for individuals aged 18 years or older.

Users must provide accurate age and account information, comply with applicable verification requirements and never allow minors to operate their accounts.

Accounts suspected of belonging to underage individuals may be restricted or terminated. Additional verification may be required.`,
  },
  {
    title: 'Respect and Community Conduct',
    body: `Every user deserves dignity and respect.

Abusive communication, threats, targeted humiliation, intimidation, repeated unwanted contact, coordinated harassment and deliberate disruption of another user's experience are prohibited.

Disagreements are permitted. Personal attacks and abusive behaviour are not.`,
  },
  {
    title: 'Hate Speech and Discrimination',
    body: `LIVEXA prohibits hatred, discrimination, violence and dehumanisation based on race, ethnicity, nationality, religion, gender, gender identity, sexual orientation, disability, medical condition, caste or immigration status.

Promotion of hateful organisations, discriminatory violence and hateful ideologies is prohibited.`,
  },
  {
    title: 'Nudity and Sexual Content',
    body: `Although LIVEXA is an adults-only platform, pornography and sexual services are prohibited.

Prohibited content includes sexually explicit material, sexual activity, sexualised nudity, sexual exploitation, coercion, solicitation of sexual services, non-consensual intimate imagery and unwanted sexual messages.

Sexually explicit performances in exchange for virtual gifts are prohibited.

These restrictions apply to LIVE broadcasts, videos, profiles, messages and all other platform features.`,
  },
  {
    title: 'Child Safety and Protection',
    body: `LIVEXA maintains a zero-tolerance policy towards Child Sexual Abuse and Exploitation (CSAE).

Child Sexual Abuse Material (CSAM), child grooming, sexualisation of minors, predatory behaviour, child trafficking, sexual solicitation and commercial sexual exploitation of children are strictly prohibited.

These prohibitions include digitally generated, manipulated and AI-generated exploitative material.

LIVEXA will take appropriate action upon becoming aware of prohibited material, including removal, account restrictions and reporting confirmed CSAM to NCMEC or the relevant regional authority, as applicable.

Evidence may be preserved where legally required.

Users should report suspected exploitation immediately and must not download, copy or redistribute suspected illegal material.`,
  },
  {
    title: 'Violence and Graphic Content',
    body: `Content promoting, glorifying or encouraging serious violence is prohibited.

This includes credible threats, extreme graphic violence, torture, deliberate cruelty, animal abuse, violent criminal activity and promotion or recruitment for terrorist or violent extremist organisations.

Legitimate educational, documentary and public-interest content may be assessed according to its context, presentation and potential harm.`,
  },
  {
    title: 'Suicide, Self-Harm and Dangerous Activities',
    body: `Responsible discussions about mental health, recovery and personal well-being are permitted.

Encouraging or glorifying suicide or self-harm, providing self-harm instructions, promoting dangerous challenges and pressuring individuals into unsafe acts are prohibited.

Harmful activities in exchange for virtual gifts are prohibited.

Individuals facing an immediate emergency should contact local emergency services or qualified support organisations.`,
  },
  {
    title: 'Illegal Activities and Prohibited Goods',
    body: `LIVEXA must not be used to facilitate, promote or organise unlawful activities.

Prohibited activities include illegal drug distribution, human trafficking, unlawful weapons trading, money laundering, theft, unauthorised gambling, criminal solicitation, counterfeit goods and unauthorised access to computer systems.

Users must comply with applicable laws in their jurisdiction.`,
  },
  {
    title: 'Fraud, Scams and Financial Abuse',
    body: `Deceptive activities intended to obtain money, virtual items, personal information or other benefits are prohibited.

This includes investment scams, phishing, account theft, fake giveaways, fraudulent payments, unauthorised coin recharge services, compromised account trading, extortion, misleading income promises and reward system manipulation.

Never request another person's password, verification code or confidential payment information.`,
  },
  {
    title: 'LIVE Streaming Guidelines',
    body: `LIVE hosts must maintain a safe and respectful environment, follow these Guidelines, respect privacy and consent, and use moderation controls responsibly.

Dangerous, illegal or sexually explicit performances are prohibited.

Hosts must never pressure viewers into purchasing or sending virtual gifts.

Viewers must respect hosts, guests and other viewers.

LIVEXA may interrupt or terminate broadcasts to address safety concerns or policy violations.`,
  },
  {
    title: 'Multi-Guest and PK Battle Guidelines',
    body: `Multi-Guest LIVE and PK Battles are intended for entertainment, collaboration and friendly competition.

Abusive competition, humiliation, dangerous or degrading punishments, sexual challenges, forced gifting, fraudulent transactions, score manipulation and unauthorised gambling or cash wagering are prohibited.

Hosts and authorised moderators must use guest management privileges responsibly.

Winning or losing a PK Battle does not justify harmful behaviour.`,
  },
  {
    title: 'Virtual Coins, Gifts and Creator Earnings',
    body: `Virtual gifts allow eligible users to voluntarily support creators.

Coins must be obtained through authorised methods. Purchased coins are intended for authorised in-platform use and are not directly redeemable for cash by purchasers.

Unauthorised coin trading, account trading, balance transfers, fraudulent recharges and manipulation of gift transactions, rankings or gifting levels are prohibited.

Creators must not offer prohibited services or use threats, deception or emotional manipulation to obtain gifts.

Creator earnings and withdrawals, where available, are subject to eligibility, identity verification, applicable laws and separate financial terms.

LIVEXA does not guarantee income.

Financial features may be restricted during investigations of suspected fraud or policy violations, subject to applicable law.`,
  },
  {
    title: 'Authenticity and Impersonation',
    body: `Deceptive impersonation of individuals, organisations, creators or LIVEXA staff is prohibited.

Fraudulent verification badges, stolen identities, compromised credentials, ban evasion and manipulated media intended to deceive or harm others are prohibited.

Stage names, creative identities and clearly identified parody may be permitted when they are not misleading or harmful.`,
  },
  {
    title: 'Privacy and Personal Information',
    body: `Users must respect the privacy of others.

Without appropriate consent or lawful justification, users must not distribute another person's private address, location, telephone number, email, identity documents, banking information, account credentials, confidential communications or private recordings.

Doxxing, stalking, unauthorised surveillance and threats to disclose private information are prohibited.

Private account settings and access restrictions must be respected.`,
  },
  {
    title: 'Copyright and Intellectual Property',
    body: `Users must only upload, broadcast or distribute content they own or are legally authorised to use.

Unauthorised distribution of copyrighted videos, music, protected broadcasts, original creative work, trademarks or branding is prohibited.

LIVEXA may remove infringing content and restrict accounts in response to valid intellectual property complaints, in accordance with applicable law.

Repeated infringement may result in account termination.`,
  },
  {
    title: 'Spam and Artificial Engagement',
    body: `LIVEXA requires authentic community engagement.

Automated likes, follows or comments, fake viewer counts, fraudulent engagement, unauthorised bots, repetitive promotions, unsolicited mass messages and manipulation of recommendation systems are prohibited.

Artificial gift transactions, rankings and exploitation of technical vulnerabilities are prohibited.`,
  },
  {
    title: 'Misinformation and Deceptive Content',
    body: `Intentionally deceptive content creating a serious risk of harm is prohibited.

This includes fraudulent medical claims, false emergency announcements, dangerous health misinformation, deceptive financial information and manipulated media intended to cause serious harm or incite violence.

AI-generated or significantly manipulated content must be identified when it could materially mislead viewers.

Responsible discussion, personal opinions and legitimate debate are permitted.`,
  },
  {
    title: 'Reporting and Content Moderation',
    body: `Users are encouraged to report content, accounts and activities that violate these Guidelines.

LIVEXA's moderation framework provides for reporting, blocking, reviewing violations, taking appropriate action and escalating serious safety concerns.

Reports must be submitted honestly and in good faith.

False reporting, coordinated misuse of reporting tools and retaliation against reporting users are prohibited.

Relevant content and account activity may be reviewed in accordance with applicable laws and the Privacy Policy.`,
  },
  {
    title: 'Account Restrictions and Enforcement',
    body: `Enforcement decisions may consider the severity, frequency, context and potential harm of violations.

Actions may include warnings, content removal, commenting or messaging restrictions, LIVE restrictions, broadcast termination, gifting or financial restrictions, temporary suspension and permanent account termination.

Serious violations may result in immediate suspension or termination without prior warning.

LIVEXA may cooperate with relevant authorities where appropriate or legally required.

Purchased coins, creator status and Gifter Levels do not exempt users from these Guidelines.`,
  },
  {
    title: 'Appeals and Account Restoration',
    body: `Users who believe an enforcement action was applied incorrectly may request a review through LIVEXA's designated appeal process.

Appeals should include relevant account information, the disputed action and reasons for reconsideration.

LIVEXA may uphold, modify or reverse a decision following review.

Submitting an appeal does not automatically restore an account.

Creating or using alternative accounts to evade restrictions is prohibited.`,
  },
  {
    title: 'Platform Security',
    body: `Users must not compromise LIVEXA's infrastructure, security or technical systems.

Unauthorised access, vulnerability exploitation, malware distribution, interference with LIVE services, coin balance manipulation, security circumvention and unauthorised collection of user information are prohibited.

Suspected vulnerabilities should be reported responsibly through designated support channels.`,
  },
  {
    title: 'Changes to These Guidelines',
    body: `LIVEXA may update these Guidelines to address new features, emerging safety risks, legal requirements and operational changes.

Updated Guidelines will be available through official LIVEXA channels.

Where required, users will be notified of material changes and may be asked to acknowledge or accept updated policies.`,
  },
  {
    title: 'Contact and Community Support',
    body: `Official support, appeal and child safety contact details will be provided before publication of these Guidelines.

Users should contact appropriate local emergency services when facing an immediate threat to personal safety.`,
  },
];

export default function LivexaCommunityGuidelinesScreen({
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
            Community Guidelines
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
              A safer community for everyone
            </Text>

            <Text style={s.version}>
              VERSION 1.0 - DRAFT
            </Text>

            <Text style={s.heroBody}>
              Our mission is to create a safe, respectful,
              inclusive and enjoyable environment for live
              entertainment and meaningful connections.
            </Text>

            <Text style={s.heroBody}>
              These Guidelines apply to all users, creators,
              hosts, guests and moderators, including videos,
              stories, LIVE broadcasts, comments, messages,
              profiles and virtual gifts.
            </Text>

            <View style={s.ageBadge}>
              <Text style={s.ageText}>
                18+ COMMUNITY
              </Text>
            </View>
          </View>

          {GUIDELINES.map((section, index) => (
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
              Respect. Safety. Responsibility.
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