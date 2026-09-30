import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Smoove Privacy Policy",
  description: "How Smoove collects, uses, protects, and deletes information."
};

const lastUpdated = "September 23, 2026";

const sections = [
  {
    title: "1. Overview",
    body: "Smoove is an adults-only dating service operated by Manna Tech using the same account system and infrastructure as Scrolls. This Privacy Policy explains how information is collected, used, disclosed, retained, and controlled when you use Smoove. The Scrolls Privacy Policy continues to apply to activity you perform in Scrolls, while this policy addresses Smoove's dating features."
  },
  {
    title: "2. Shared Scrolls Account",
    body: "You may sign in to Smoove with an existing Scrolls account or create a shared account from Smoove. Account information may include your username, email address, authentication credentials, account identifier, date of birth, account status, and password-recovery events. Your email address and login credentials are not displayed on your Smoove dating profile. Using the same account lets us authenticate you across supported Manna Tech services without creating a separate password for each app."
  },
  {
    title: "3. Smoove Profile Information",
    body: "To create a Smoove profile, you provide a profile name, date of birth or age information, gender identity, the genders you would like to date, a reveal photo, and written or voice-based profile content. You may also provide a city, occupation, prompt responses, a voice introduction, and an optional link to your Scrolls identity. Gender identity and dating preferences may reveal sensitive information about you. We use those selections to operate mutual-preference filtering and do not display your email address as part of your dating profile."
  },
  {
    title: "4. Location and Distance",
    body: "If you allow Location access, Smoove receives location coordinates from your device to calculate approximate distance and prioritize compatible profiles near you. Discovery begins with nearby profiles, currently within about 20 miles, and may expand farther when compatible nearby profiles are unavailable. Your coordinates are not shown to other users; other people may see an approximate distance or general city. Smoove does not require continuous background location tracking. You can revoke location access in iOS Settings, but location-based discovery may then be limited."
  },
  {
    title: "5. Photos, Voice Recordings, and Written Content",
    body: "Photos, voice introductions, voice messages, and written responses you choose to provide are processed on your device and uploaded to our media and cloud providers so Smoove can store and deliver them. Profile photos are withheld from normal discovery and are returned for display after the reveal conditions are met. Voice introductions and written responses are visible to people who receive your profile. Temporary local recording files may be created during capture and upload. No technical control can prevent another person from recording, copying, or sharing content after it becomes visible or audible to them."
  },
  {
    title: "6. Likes, Matches, Messages, and Reveal Progress",
    body: "We process passes, sent and received likes, matches, message history, voice-message metadata, timestamps, unmatches, blocks, reports, and each participant's reply count. This information is used to operate matching, prevent repeated recommendations, deliver conversations, enforce safety controls, and determine when a matched pair has each replied twice so profile photos can be revealed. The identities of people you like are visible in your Smoove Likes area and may become visible to the recipient as part of the matching experience."
  },
  {
    title: "7. Connected Scrolls and Circles Features",
    body: "You may choose to link your Scrolls profile after creating a Smoove profile. When enabled, your Scrolls username may be shared with an eligible match. After Smoove's reveal conditions are satisfied, matched users may also be offered a Circles handoff that creates or opens a private Circles conversation. Activity that continues in Scrolls or Circles is governed by the privacy terms and controls of those services. Smoove does not automatically publish your dating profile as a Scrolls post."
  },
  {
    title: "8. Phone Numbers and External Contact",
    body: "If you voluntarily type a phone number, link, or other contact information into a conversation, it is delivered to the matched participant and can be copied or used outside Smoove. You control whether to share that information. Calls, text messages, external websites, and communications outside Smoove are handled by the relevant carrier, app, website, or service and are subject to their own privacy practices."
  },
  {
    title: "9. Advertising and Sponsored Cards",
    body: "Smoove may display clearly labeled sponsored cards supplied through Scrolls Ads. We may process delivery, impression, dismissal, and link-opening information needed to serve, secure, measure, and improve those placements. Advertisers may receive aggregated or campaign-related performance information. Smoove does not currently use App Tracking Transparency identifiers to track you across other companies' apps and websites. If our advertising practices materially change, we will update our disclosures and request any consent required by Apple or applicable law."
  },
  {
    title: "10. Permissions",
    body: "Smoove may request access to your Microphone to record voice introductions and messages, Camera to take a reveal photo, Photos to select or save profile media, Location When In Use to calculate distance, Contacts for an optional connected-app invite feature, and Notifications for message or match alerts. When Contacts access is used, contact details are read on your device and are not uploaded to our servers. Smoove only uses a permission for the feature described when it is requested. You can change permissions in iOS Settings, although the associated feature may stop working."
  },
  {
    title: "11. Safety, Moderation, and Abuse Prevention",
    body: "We use account, profile, interaction, block, report, and technical data to detect spam, fraud, harassment, impersonation, underage use, threats, prohibited sexual content, and other violations. Reported profiles, writing, photos, voice recordings, and messages may be reviewed by authorized reviewers. We may remove content, prevent contact, restrict discovery, preserve evidence, suspend features, or terminate access when necessary to protect users, enforce policy, comply with law, or respond to valid legal process."
  },
  {
    title: "12. Service Providers and Disclosure",
    body: "We use service providers for authentication, databases, cloud storage, media delivery, email, security, diagnostics, and Apple platform services. They process information on our behalf to operate Smoove. We may also disclose information when required by law, to respond to valid legal process, to investigate fraud or safety threats, during a business transfer, or with your direction or consent. We do not sell personal information for money."
  },
  {
    title: "13. Retention, Unmatching, and Chat Removal",
    body: "Smoove keeps information for as long as reasonably necessary to operate the service and meet the purposes described here. Unmatching ends the Smoove match and removes that Smoove conversation from active backend chat records. Deleting a Smoove profile removes its active dating profile, likes, matches, and messages. Limited records may be retained when reasonably necessary for safety, fraud prevention, backups, support, legal compliance, or dispute resolution. Information already copied by another user or sent to an external service cannot be deleted by Smoove."
  },
  {
    title: "14. Deleting Smoove and the Shared Account",
    body: "Deleting your Smoove profile removes your Smoove dating presence but does not delete your shared Scrolls account, Scrolls posts, Circles activity, or email login. To delete the complete shared account and associated content, use Delete my entire account in Smoove settings or the full account-deletion option in Scrolls. We may ask you to reauthenticate before processing deletion. Data that must be retained for security or legal reasons may be kept only for the period reasonably required."
  },
  {
    title: "15. Your Choices and Rights",
    body: "You can edit profile content, replace your reveal photo or voice introduction, change discovery preferences, remove sent likes, control whether you appear in Discover, link or unlink your Scrolls profile, unmatch, block, report, delete your Smoove profile, and manage device permissions. Depending on where you live, you may also have rights to request access, correction, deletion, portability, or limits on certain processing. We may verify your identity before completing an account-specific request."
  },
  {
    title: "16. Adults Only, Security, and Changes",
    body: "Smoove is only for people age 18 or older. We use administrative, technical, and organizational safeguards intended to protect information, but no service can guarantee absolute security. We may update this policy when Smoove's features, legal obligations, or data practices change. Material updates may be presented in the app for renewed acknowledgement."
  },
  {
    title: "17. Contact",
    body: "For privacy requests, safety concerns, or questions about this policy, contact support@scrolls.app. Please do not include passwords, financial information, or unnecessary sensitive details in a support message."
  }
] as const;

export default function SmoovePrivacyPage() {
  return (
    <div>
      <SiteHeader />
      <section className="mx-auto max-w-3xl px-5 pb-16">
        <div className="scrolls-glass rounded-[2rem] p-7">
          <p className="text-sm font-bold uppercase tracking-[0.22em] text-scrolls-gold">
            Smoove by Manna Tech
          </p>
          <h1 className="mt-3 text-4xl font-black">Privacy Policy</h1>
          <p className="mt-3 text-sm text-white/60">Last updated: {lastUpdated}</p>
          <div className="mt-7 space-y-7">
            {sections.map((section) => (
              <div key={section.title}>
                <h2 className="text-lg font-black text-white">{section.title}</h2>
                <p className="mt-2 text-sm leading-7 text-white/72">{section.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
