import { clarityEnabled } from "@/lib/clarity";

export const metadata = {
  title: "Privacy",
  description: "What Bucketlist stores, why, and who it's shared with: your trips stay private, AI and Places only see trip details, and you can delete your account any time.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 leading-relaxed">
      <p className="rounded-xl bg-sun/15 p-3 text-sm">📝 Draft placeholder. Replace with a real privacy policy before launching publicly.</p>
      <h1 className="font-display text-3xl font-bold">Privacy policy</h1>
      <p>We store what you give us to run the app: your name, email, home country, currency, travel preferences, bucket list, trips and bookings. Your data is private to your account.</p>
      <p>To build itineraries we send trip details (destination, dates, interests, but not your name or email) to an AI provider and to Google Places. Booking emails you paste are sent to the AI provider to read the details.</p>
      <p>We count visits with Vercel Analytics, which uses no cookies and collects no personal data, and with Google Analytics, which uses cookies to tell visits apart and shows us things like which pages are read and when a plan is started. Google Analytics does not get your name, email or trips. When you click a partner link (a hotel, tour or ticket site), we count the click by partner, page and destination, but not who you are. If you arrive from one of our YouTube videos, a cookie that ends when you close your browser notes &quot;youtube&quot; (nothing about you), so those visits and clicks can be counted as coming from YouTube. See our <a href="/disclosure" className="underline">affiliate disclosure</a>. The homepage also loads a script from our affiliate network, Travelpayouts, which may set its own cookies.{" "}
        If you&apos;re in Europe, the UK or Switzerland, we ask first: Google Analytics runs without cookies, and the
        Travelpayouts script and the YouTube cookie wait, until you press Accept on our cookie banner. Anyone can change
        their choice at any time with &quot;Cookie settings&quot; at the bottom of every page.{clarityEnabled() && (
        <>
          {" "}We also use Microsoft Clarity to see how pages are used: where people click and scroll, and short replays of visits. Anything you type is hidden from these recordings, and Clarity never runs on the sign-in, sign-up, account or admin pages. Clarity may set cookies that last up to a year (for visitors in Europe, the UK and Switzerland, only after they accept cookies), and Microsoft processes this data under its{" "}
          <a href="https://www.microsoft.com/privacy/privacystatement" className="underline" target="_blank" rel="noopener noreferrer">privacy statement</a>.
        </>
      )} If you send a note with the Feedback button, we keep it (with your email, if you give it or are signed in) to improve the app.</p>
      <p>We use your email only to verify your account and reset your password. You can delete your account at any time from Account → Delete my account (on the website or in the app). That permanently removes your profile, bucket list, trips, itineraries and uploaded bookings.</p>
    </article>
  );
}
