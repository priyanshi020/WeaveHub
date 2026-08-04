# Demo video — recording guide and voiceover script

**Target length: 7–8 minutes.** Long enough to cover both modules properly, short
enough that a judge watches to the end.

Voiceover is written to be read at a normal pace (~145 words/minute). Read it
conversationally — you're walking a colleague through your work, not reciting.

---

## Pre-flight checklist

Do all of this **before** you hit record.

**Data**
- [ ] `npm run seed:fresh` — resets to the intended demo state (buyer has 6 orders
      and 2 items already in the cart, `newbuyer@` is un-onboarded, Meridian Mills
      has 2 inventory alerts and a pending order).

**Site**
- [ ] Open the live URL and click around for a minute so the service is warm.
- [ ] Confirm the landing page images have loaded.

**Browser**
- [ ] 1920×1080 window, zoom at 100%.
- [ ] Hide the bookmarks bar (`Ctrl+Shift+B`) and close extra tabs.
- [ ] Use a clean profile — no extension icons, no personal bookmarks.
- [ ] **Two windows side by side, or two browser profiles:** window A signed in as
      the buyer, window B as the supplier. This saves ~40 seconds of sign-in time
      and lets you show the order landing on the supplier side immediately.

**Audio**
- [ ] Test your mic level first. Record voiceover *after* the screen capture if you
      can — it's far easier to get clean narration when you aren't also clicking.
- [ ] If you narrate live, turn off notifications (`Win+A` → Focus assist).

**Voice features**
- [ ] Voice input needs **Chrome or Edge** and microphone permission. Test the mic
      button in the assistant once before recording. Firefox has no speech
      recognition — the button hides itself, which is fine, but don't record in it.

---

## Scene 1 — Open (0:00–0:25)

**Screen:** Landing page, top of the hero.

> "This is WeaveHub — a B2B textile marketplace connecting fabric buyers with
> mills and suppliers.
>
> The problem it solves is specific. Sourcing fabric today means a chain of
> emails just to find out a price, a minimum order quantity, and whether the
> material is even in stock. WeaveHub puts all of that on the page.
>
> There are two sides to it — the buyer experience and the supplier experience.
> I'll walk through both, and the AI assistant that runs across the buyer journey."

---

## Scene 2 — Discovery (0:25–1:10)

**Screen:** Scroll the landing page slowly.

> "The landing page is built for a sourcing buyer, not a consumer. Seventy-plus
> fabrics across ten categories, from ninety-GSM cambric up to four-ninety-GSM raw
> selvedge denim.
>
> Every category tile shows a live product count — that comes from the database,
> not a hardcoded number."

**[SCROLL to the featured rail. Hover one card.]**

> "And look at what's on a product card: price per metre, minimum order quantity,
> fabric weight in GSM, lead time, certifications, and live stock. That's what a
> buyer actually decides on. It's the information that usually takes three emails
> to get."

---

## Scene 3 — Marketplace and filtering (1:10–2:10)

**[CLICK "Browse the marketplace".]**

> "Here's the full catalogue with faceted filtering."

**[In the sidebar: tick "In stock now". Then Category → Cotton.]**

> "I can filter by availability, category…"

**[CLICK the "Light · 100–180" GSM band.]**

> "…and by fabric weight — buyers think in weight classes, so that's how the
> filter works, not as a raw number field.
>
> Notice the counts next to each category. Those are computed against the *other*
> active filters, so I can always see what widening a choice would give me,
> instead of clicking into an empty page."

**[Open the Certification group. Tick GOTS.]**

> "I'll add a certification requirement — GOTS, for organic cotton."

**[Point at the URL.]**

> "Every filter lives in the URL, so this exact view is a link I can send to a
> colleague. Sort orders, pagination, and a grid or list layout are all here too."

---

## Scene 4 — Product detail (2:10–2:55)

**[CLICK "Organic Cotton Poplin 120 GSM".]**

> "The product page carries the full specification — composition, GSM, width,
> weave, finish, shrinkage, care."

**[SCROLL the right-hand panel to the volume pricing table.]**

> "This is the part I'd point at. Volume pricing is visible upfront — you don't
> negotiate to find it out."

**[In the quantity stepper, set 1200.]**

> "Watch what happens when I raise the quantity to twelve hundred metres. The
> price drops to a hundred and ninety-six rupees, the active tier highlights, and
> the order value recalculates. The stepper also enforces the supplier's minimum
> order — I can't go below a hundred metres."

**[CLICK a colour swatch.]**

> "Colours are per-shade, and a supplier can mark one temporarily unavailable."

---

## Scene 5 — The AI assistant (2:55–4:25) ⭐ *your differentiator*

**[CLICK "Ask the assistant" bottom-right.]**

> "Now the AI assistant. This is available across the whole buyer journey."

**[CLICK the starter prompt "GOTS certified cotton under ₹250 a metre".]**

> "I'll ask in plain language."

**[Wait for the reply. Point at the "Read as:" chips.]**

> "Two things worth noticing. First, it shows me how it read my question — it
> pulled out the material, the budget ceiling and the certification as separate
> constraints. Second, and this is the important part…"

**[Point at the product results.]**

> "…every fabric, price and stock level here is real. The architecture is
> deliberate: the language understanding and the product retrieval are both
> deterministic code running against MongoDB. A language model only phrases the
> answer over records that were already retrieved.
>
> That means the assistant cannot invent a fabric, a price, or a mill. When
> nothing matches, it tells you which constraint to relax instead of making
> something up — which is exactly what it did here."

**[CLICK the "Compare the top 3" follow-up chip.]**

> "The follow-ups are contextual. Let me compare those."

**[Comparison page loads.]**

> "Full side-by-side: specification, commercial terms, certifications — with the
> best value on each axis badged. Cheapest, lightest, smallest minimum order,
> fastest lead time. And this comparison is a shareable URL too, because a
> sourcing decision usually involves more than one person."

**[Go back. Open the assistant on the product page. CLICK the mic and say: "Is 120 GSM right for summer shirting?"]**

> "It also takes voice — and it answers questions about the fabric I'm currently
> looking at, grounded in that specific listing."

**[Point at the speaker icon in the assistant header.]**

> "It can read replies back too, which matters if you're on a factory floor.
>
> And to be clear — browsing, search and filtering all work completely without
> the AI. It's an addition, never a dependency."

---

## Scene 6 — Cart and checkout (4:25–5:20)

**[CLICK the cart icon.]**

> "The cart is grouped by supplier — and that's not cosmetic."

**[Point at the two supplier groups, then the "Will become" panel.]**

> "A cart spanning two mills becomes two separate orders at checkout, because each
> supplier fulfils independently. The buyer sees that split before they commit.
>
> Each line also flags its own problems — if stock moved, the price changed, or
> you've dropped below the minimum order, it says so, and checkout blocks until
> it's resolved."

**[CLICK "Proceed to checkout".]**

> "Checkout is two steps. Shipping details are pre-filled from the buyer's saved
> address."

**[CLICK "Review order".]**

> "Then a review showing exactly what each supplier will receive, with freight and
> GST broken out per order.
>
> Payments are out of scope for this prototype, as the brief specified, so orders
> are raised on invoice terms."

**[CLICK "Place orders".]**

> "And there's the confirmation — two orders, one per supplier, each with its own
> order number and expected delivery date."

---

## Scene 7 — Buyer dashboard (5:20–5:50)

**[CLICK "View all my orders" → then an in-progress order.]**

> "On the buyer dashboard: total spend, active orders, and live fulfilment status
> pulled from what the supplier has actually done.
>
> Each order has a full timeline — every status change, when it happened, and any
> note the supplier attached. Buyers can cancel while an order is still pending,
> and reorder any past order in one click."

---

## Scene 8 — AI onboarding (5:50–6:35) ⭐ *second differentiator*

**[Sign out. Go to /register. Show the two role cards, then sign in as `newbuyer@weavehub.test`.]**

> "Registration lets you pick which side of the marketplace you're on — buying or
> selling. I've pre-made this buyer account to save time, and it hasn't been
> onboarded yet.
>
> Instead of a twelve-field form, onboarding is a conversation you can type or
> speak through."

**[Type or paste, in one message:]**

```
We are Nova Kidswear, a garment manufacturer doing kids t-shirts in organic cotton jersey, about 3000 metres a month, budget around 250 a metre
```

**[Send. Let the panel update.]**

> "One sentence. Watch the panel underneath."

**[Point at "Captured so far".]**

> "It extracted seven separate fields from that — company name, business type,
> industry, fabric categories, fabric types, typical order size, and budget band.
> It correctly read three thousand metres as the run size and two-fifty as the
> per-metre price — two numbers in one sentence, each going to the right field.
>
> It jumped from question one to question eight, because it doesn't ask for what
> you've already told it. And there's a form toggle for anyone who'd rather fill
> boxes — both write to exactly the same profile record."

---

## Scene 9 — Supplier dashboard (6:35–7:05)

**[Switch to the supplier window, signed in as Meridian Mills.]**

> "Now the supplier side. This is Meridian Mills, a cotton mill.
>
> The dashboard leads with what a supplier acts on: total products, pending
> orders, revenue, inventory value. The order pipeline across the middle is
> clickable — one pending order needing confirmation right there."

**[Point at inventory alerts.]**

> "And inventory alerts on the right, driven by each product's own low-stock
> threshold — not one global number. One fabric is out of stock, another has
> fallen below its threshold."

---

## Scene 10 — Inventory management (7:05–7:40)

**[CLICK Inventory.]**

> "The catalogue. Stock is the field a supplier changes most often, so it's
> editable in place."

**[CLICK a stock number, type a new value, save.]**

> "One click, type, save — no round trip through a form."

**[CLICK Edit on any product, scroll the form quickly.]**

> "The full product form has everything a listing needs — specification, image
> upload with a designated main image, a colour builder, certifications, volume
> pricing tiers, and a live preview of the commercial terms as you type.
>
> Deleting is guarded too: if an open order still references a fabric, the app
> refuses and tells you to mark it out of stock instead."

---

## Scene 11 — Closing the loop (7:40–8:15)

**[CLICK Orders.]**

> "And here's the order I placed as a buyer a minute ago, arriving on the supplier
> side."

**[Open it. CLICK "Mark accepted", add a note, confirm.]**

> "The workflow is forward-only — pending, accepted, preparing, ready for dispatch,
> completed. That rule lives in one place on the server, and the buttons here are
> rendered from what the API says is allowed, so the interface can't offer an
> invalid transition.
>
> I'll accept it and add a note."

**[Switch to the buyer window, refresh the order.]**

> "And on the buyer's side, the status and my note are already there on their
> timeline. That's the full loop — discovery, order, fulfilment."

---

## Scene 12 — Engineering (8:15–8:45)

**Screen:** Your editor, or just talk over the app.

> "Quickly on how it's built. MERN stack — MongoDB, Express, React and Node.
>
> Authentication is JWT with short-lived access tokens and httpOnly refresh
> cookies, and role-based access control separating the two sides. Supplier routes
> are scoped by middleware, so one supplier can't reach another's data even by
> guessing an ID — I tested that specifically.
>
> Every request body and query is schema-validated. Orders store a snapshot of
> each product at purchase time, so they stay accurate historical records even
> after a supplier edits a listing.
>
> The frontend is code-split per route, keyboard accessible, and responsive down
> to three-seventy-five pixels."

---

## Scene 13 — Close (8:45–9:00)

**Screen:** Landing page again.

> "That's WeaveHub — both sides of a textile marketplace working end to end, with
> an AI assistant that's genuinely grounded in real inventory.
>
> The live site and the repository are in the description. Thanks for watching."

---

## Recording tips that actually matter

**Move slowly.** The instinct is to rush. Judges need a beat to read what's on
screen — pause about two seconds after each click before you speak again.

**Zoom in on the small stuff.** The volume pricing table, the "Read as:" chips and
the inventory alerts are your strongest details and also the smallest text on
screen. If your tool supports zoom-on-click, use it there.

**Don't narrate your mouse.** Say *what it means*, not "now I'm clicking here."
Compare: "now I click the GSM filter" versus "buyers think in weight classes, so
that's how the filter works."

**If something breaks, keep going.** Cut it later. Stopping to restart kills your
delivery far more than a small stumble.

**Lead with the differentiators.** If you end up needing to cut for length, protect
Scene 5 (the assistant) and Scene 8 (AI onboarding). Trim Scene 12 first — the
README covers the engineering in more depth anyway.

**Free tools:** OBS Studio (best quality, free), or Windows Game Bar `Win+G` for a
quick capture. For editing, DaVinci Resolve is free and handles voiceover tracks well.

---

## Submission checklist

- [ ] Live URL, opened and warm — plus the cron-job.org pinger running so it stays that way
- [ ] Video uploaded (YouTube unlisted, or Drive with link sharing on)
- [ ] Demo credentials in the video description, so judges can click through
      themselves: `buyer@weavehub.test` / `supplier@weavehub.test`, password
      `Password123`
- [ ] Both links posted to the Telegram submission group
