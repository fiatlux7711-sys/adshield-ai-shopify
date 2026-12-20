import { data, Link, useLoaderData } from "react-router";
import { auditText } from "../lib/compliance-rules.server";
import styles from "./_index/styles.module.css";

const products = [
  { label: "Example wellness listing", copy: "Cures back pain" },
  { label: "Example household listing", copy: "100% eco-friendly" },
  { label: "Example travel bottle", copy: "Stainless steel travel bottle with a twist lid." },
] as const;

export const meta = () => [
  { title: "Sample product-copy audit | AdShield AI" },
  { name: "robots", content: "noindex" },
];

export function loader() {
  const headers = { "Cache-Control": "no-store" };
  if (process.env.ADSHIELD_SAMPLE_PREVIEW !== "true") throw data(null, { status: 404, headers });
  // This intentionally does not take a shop, product URL, or any user input.
  // The rules are the same local checks used by the merchant scan.
  return data({ products: products.map(({ label, copy }) => ({ label, copy, issues: auditText(copy).issues })) }, { headers });
}

export default function SampleAudit() {
  const { products: examples } = useLoaderData<typeof loader>();
  const flagged = examples.filter(({ issues }) => issues.length > 0).length;
  return (
    <main className={styles.index}>
      <div className={styles.content}>
        <Link to="/">Back to AdShield AI</Link>
        <h1 className={styles.heading}>Sample product-copy audit</h1>
        <p className={styles.text}>Fictional products only. No store connected, no content changed, and no external service called.</p>
        <p><strong>{examples.length} examples checked · {flagged} with wording to review</strong></p>
        <ul className={styles.list}>
          {examples.map(({ label, copy, issues }) => (
            <li key={label}>
              <h2>{label}</h2>
              <p>Example copy: <q>{copy}</q></p>
              {issues.length === 0 ? <p>No wording flagged by these checks.</p> :
                issues.map((issue) => (
                  <section key={issue.category}>
                    <h3>{issue.title} · {issue.severity.toLowerCase()} priority</h3>
                    <p>Flagged phrase: <q>{issue.evidence}</q></p>
                    <p>{issue.explanation}</p>
                    <p><strong>Suggested next step:</strong> {issue.suggestion}</p>
                  </section>
                ))}
            </li>
          ))}
        </ul>
        <p className={styles.text}>This screens product wording for review. It does not determine legal compliance or measure ad spend.</p>
      </div>
    </main>
  );
}
