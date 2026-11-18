<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep institute brand identity in `src/lib/site.ts` and use its uploaded logo pointers across public pages; this keeps renaming and imagery consistent.
- Define institute royal navy, blue, gold, and surface colors as semantic tokens in `src/styles.css`; this keeps site-wide theming coherent.
- Keep study-path generation behind an authenticated server function and match recommendations against published courses server-side; this prevents leaked credentials and invented course links.
- Price fee challans server-side in `src/lib/challan.functions.ts` and number them with a DB trigger; the client never decides amounts or challan IDs.
- Serve brand images from `public/brand` via `BRAND` in `src/lib/site.ts`; Lovable-only asset URLs break on external hosts like Vercel.
- Play lectures only through `src/components/WatermarkPlayer.tsx`, which converts share links to embeds and overlays a per-user moving watermark; never link raw video URLs.
- Grade quizzes only in `src/lib/quiz.functions.ts` (answers never sent to the browser); certificate fee and number are enforced by a DB trigger.
- Configure numbered certificate ads and delivery availability/pricing through shared settings; server-issued watch ticks and distinct completed slots gate digital certificates, and a database guard validates delivery requests and advance/COD choice.

- Generate free certificate previews and downloads with one PDF renderer so their logo watermarks cannot diverge.
- Render certificate signatures from cleaned original-upload image pointers, preserving handwriting and aspect ratio rather than generating or typesetting substitutes.
- Derive course billing mode from current course data, not enrollment amount, so free-to-paid changes restore payment controls.
- Store the global courses notice and optional UTC launch deadline in site_settings and derive countdown/availability through the shared hook across catalog surfaces; admin dates use Pakistan time and writes use the existing RLS-protected client, so deadlines need no background database job.
- Encode document type and database-issued number in QR codes through one PDF helper; QR codes identify documents and are not proof of payment or authenticity.
- Generate sitemap.xml from a server route listing only published course slugs, and none while the courses notice is active; static files would go stale.
- Allowlist public site_settings keys, validate contact inserts with column-scoped grants, and bind private lecture reads to the exact saved lecture plus caller enrollment; this prevents new settings, submission metadata, and unrelated video files from leaking.
- Keep reward balances, idempotent ledger credits, first-purchase commissions and reserved withdrawals atomic in protected database functions; verified sessions supply identities, never browser amounts or balances.
- Fetch wallet conversion rates server-side with freshness checks and preserve the quoted rate on withdrawal requests; conversion is not a promise of payout-provider currency support.
- Credit daily lecture rewards only through elapsed server watch ticks from direct video playback; opaque external embeds cannot prove playback and must not earn these rewards.
