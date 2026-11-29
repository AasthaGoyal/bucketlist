import { SITE_URL } from "@/lib/guide/guide-page";
import { pinterestSaveUrl, shareCardFor } from "@/lib/guide/share-card";

/** "Save to Pinterest" with the page's tall pin image. A plain link to Pinterest's save page: no third-party script. */
export function PinButton({ pagePath, description }: { pagePath: string; description: string }) {
  const card = shareCardFor(pagePath.replace(/^\/guides\//, ""));
  if (!card) return null;
  return (
    <a
      href={pinterestSaveUrl(SITE_URL, card, description)}
      target="_blank"
      rel="noopener noreferrer"
      data-event="pin_saved"
      className="btn mt-2 inline-flex border border-[#e60023]/25 bg-white px-5 py-3 text-[#c8001e] hover:bg-[#fff1f3]"
    >
      📌 Save to Pinterest
    </a>
  );
}
