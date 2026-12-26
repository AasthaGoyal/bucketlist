import { clarityEnabled } from "@/lib/clarity";

export const metadata = {
  title: "Privacy",
  description: "What Bucketlist stores, why, and who it's shared with: your trips stay private, AI and Places only see trip details, and you can delete your account any time.",
  alternates: { canonical: "/privacy" },
};

const CONTACT = "bucketlist.travelapp@gmail.com";

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-2 font-display text-xl font-bold">{children}</h2>;
}

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 leading-relaxed">
      <h1 className="font-display text-3xl font-bold">Privacy policy</h1>
      <p className="text-sm text-muted">Updated December 2026</p>
      <p>
        Bucketlist (mybucketlist.travel) is run by Aastha Goyal in New Zealand. This policy is written with New Zealand&apos;s
        Privacy Act 2020 in mind.
      </p>

      <H2>What we collect</H2>
      <p>
        <strong>Your account.</strong> If you create an account, we store what you give us to run the app: your name, email,
        home country, currency, travel preferences, bucket list, trips and bookings. Your data is private to your account. We
        use your email only to verify your account and reset your password.
      </p>
      <p>
        <strong>Feedback.</strong> If you send a note with the Feedback button, we keep it (with your email, if you give it
        or are signed in) to improve the app.
      </p>
      <p>
        <strong>Partner link clicks.</strong> When you click a partner link (a hotel, tour or ticket site), we count the click
        by partner, page and destination, but not who you are. If you arrive from one of our YouTube videos, a cookie that
        ends when you close your browser notes &quot;youtube&quot; (nothing about you), so those visits and clicks can be
        counted as coming from YouTube.
      </p>
      <p>
        <strong>Visits.</strong> We count visits with Vercel Analytics, which uses no cookies and collects no personal data,
        and with Google Analytics, which uses cookies to tell visits apart and shows us things like which pages are read and
        when a plan is started. Google Analytics does not get your name, email or trips.
        {clarityEnabled() && (
          <>
            {" "}We also use Microsoft Clarity to see how pages are used: where people click and scroll, and short replays of
            visits. Anything you type is hidden from these recordings, and Clarity never runs on the sign-in, sign-up, account
            or admin pages. Clarity may set cookies that last up to a year, and Microsoft processes this data under its{" "}
            <a href="https://www.microsoft.com/privacy/privacystatement" className="underline" target="_blank" rel="noopener noreferrer">privacy statement</a>.
          </>
        )}
      </p>

      <H2>Why</H2>
      <p>To save your trips, build your itineraries, improve the site and see which guides are useful. We never sell your data.</p>

      <H2>Who else sees it</H2>
      <p>
        To build itineraries we send trip details (destination, dates, interests, but not your name or email) to an AI
        provider (Google Gemini) and to Google Places. Booking emails you paste are sent to the AI provider to read the details.
      </p>

      <H2>Partner links</H2>
      <p>
        Some links go to booking partners such as Viator, Tiqets, Klook, Airalo, Agoda and Hostelworld, and we may earn a
        commission at no extra cost to you. Once you leave our site, the partner&apos;s own privacy policy applies. The
        homepage also loads a script from our affiliate network, Travelpayouts, which may set its own cookies. See our{" "}
        <a href="/disclosure" className="underline">affiliate disclosure</a>.
      </p>

      <H2>Cookies</H2>
      <p>
        If you&apos;re in Europe, the UK or Switzerland, we ask first: Google Analytics runs without cookies, and the
        Travelpayouts script{clarityEnabled() ? ", Clarity's cookies" : ""} and the YouTube cookie wait, until you press
        Accept on our cookie banner. Anyone can change their choice at any time with &quot;Cookie settings&quot; at the bottom
        of every page.
      </p>

      <H2>Where it&apos;s stored</H2>
      <p>
        With our hosting and database providers (Vercel and Supabase), which may keep data outside New Zealand. The services
        above (Google and Microsoft) may also process data outside New Zealand.
      </p>

      <H2>Your choices</H2>
      <p>
        You can see, correct or delete your account data at any time. Delete my account (under Account, on the website or in
        the app) permanently removes your profile, bucket list, trips, itineraries and uploaded bookings. For anything else,
        email <a href={`mailto:${CONTACT}`} className="underline">{CONTACT}</a> and we&apos;ll reply within 20 working days.
      </p>

      <H2>Changes</H2>
      <p>If this policy changes, we&apos;ll update the date at the top.</p>
    </article>
  );
}
