import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { compileMDX } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { headingId } from "@/lib/blog";
import { BookingLinks, MyTip, PlanTripBox } from "./BlogParts";

const text = (n: ReactNode): string =>
  typeof n === "string" || typeof n === "number" ? String(n) : Array.isArray(n) ? n.map(text).join("") : n && typeof n === "object" && "props" in n ? text((n as { props: { children?: ReactNode } }).props.children) : "";

/** Renders a post body. Components a post may use: <MyTip>, <PlanTripBox country="…" />, <BookingLinks country="…" city="…" />. */
export async function PostBody({ body, country, page }: { body: string; country: string; page: string }) {
  const { content } = await compileMDX({
    source: body,
    options: { mdxOptions: { remarkPlugins: [remarkGfm] } },
    components: {
      h2: ({ children }: { children?: ReactNode }) => (
        <h2 id={headingId(text(children))} className="mt-10 scroll-mt-24 font-display text-2xl font-bold text-brand sm:text-3xl">{children}</h2>
      ),
      h3: ({ children }: { children?: ReactNode }) => <h3 className="mt-6 font-display text-xl font-bold text-brand">{children}</h3>,
      a: ({ href = "", children }: ComponentProps<"a">) =>
        href.startsWith("/") ? (
          <Link href={href} className="font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand">{children}</Link>
        ) : (
          <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-4">{children}</a>
        ),
      table: ({ children }: { children?: ReactNode }) => (
        <div className="my-5 overflow-x-auto rounded-2xl ring-1 ring-line"><table className="w-full text-left text-sm">{children}</table></div>
      ),
      th: ({ children }: { children?: ReactNode }) => <th className="bg-surface-2 px-3 py-2 font-semibold">{children}</th>,
      td: ({ children }: { children?: ReactNode }) => <td className="border-t border-line px-3 py-2 align-top">{children}</td>,
      MyTip,
      PlanTripBox: (props: { country?: string }) => <PlanTripBox country={props.country ?? country} />,
      BookingLinks: (props: { country?: string; city?: string; title?: string }) => <BookingLinks country={props.country ?? country} city={props.city} title={props.title} page={page} />,
    },
  });
  return <div className="blog-body space-y-4 text-lg leading-relaxed [&_li]:ml-5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ul]:list-disc [&_ul]:space-y-1">{content}</div>;
}
