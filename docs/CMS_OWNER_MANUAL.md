# Aroma Iceland – content manual for the shop owner

This guide explains how to change the website's text, images and products
yourself. You do not need any technical knowledge. Words in *(italics in
parentheses)* are the Icelandic labels you will see in the editor.

---

## 1. Opening the editor

1. Go to **your website address + `/studio`**, for example `https://aroma.is/studio`.
2. Sign in with the account you were invited with.
3. On the left you see the content menu *(Efni)*:
   - **Site settings** *(Stillingar)* – shop name, tagline, default search text
   - **Navigation** *(Valmynd)* – the menu at the top of the site
   - **Homepage** *(Forsíða)* – the front page
   - **Footer** *(Síðufótur)* – links and the small text at the bottom
   - **Pages** *(Síður)* – About, Contact, FAQ, Delivery, Payment
   - **Legal drafts** *(Skilmálar – drög)* – Terms, Privacy, Cookies
   - **Products** *(Vörur)* – grouped by approval status
   - **Categories** *(Flokkar)*, **FAQ** *(Algengar spurningar)*, **Announcements** *(Tilkynningar)*
   - **Delivery info** *(Afhending)*, **Contact info** *(Tengiliðaupplýsingar)*
   - **Media** *(Myndir)* – all uploaded images

## 2. Two languages

Every text field has two boxes:

- **Íslenska** – required. The site cannot be published without it.
- **English** – recommended. If you leave it empty, the English website shows
  the Icelandic text instead, and the editor shows a yellow warning as a reminder.

## 3. Saving and publishing

- The editor saves your changes automatically as a **draft**. Visitors do
  **not** see drafts.
- Click **Publish** *(Birta)* at the bottom right to make the change live.
  The website updates within a few seconds – reload the page to see it.
- A red message means something required is missing (for example Icelandic
  text or image alt text). Fix it and publish again.
- Made a mistake? Use **Discard changes** before publishing, or open the
  document's **History** to restore an earlier version.

## 4. Editing the homepage

Open **Homepage** *(Forsíða)*.

**Hero** *(Aðalmynd)* – the large area at the top:
- Headline, description and up to two buttons.
- Desktop image and an optional mobile image (tall format for phones).

**Sections** *(Hlutar)* – the blocks below the hero, for example Featured
products, New arrivals, About, FAQ.

- **Change the order:** drag a section by its handle (⋮⋮) up or down. The order
  in the list is the order on the homepage.
- **Hide a section:** open it and switch off **Show on homepage** *(Sýnilegt)*.
  It stays saved and can be switched back on any time. Hidden sections are
  marked "HIDDEN (falið)" in the list.
- **Add a section:** click **Add item**, choose the section type, and fill in at
  least the title.
- **Max items** controls how many products, categories or questions a list shows.
- **Body text:** separate paragraphs with an empty line.

Publish when you are done.

## 5. Products

### Adding a product and submitting it for approval

1. Go to **Products** → **All products** → **+** (Create).
2. Fill in:
   - **Name** *(Heiti)* in Icelandic (and English).
   - **URL slug** – click **Generate**. It is created from the Icelandic name.
     Avoid changing it after the product is live (old links would break).
   - **Short description** for product cards, and the **Full description**.
   - **Categories** *(Flokkar)* – at least one.
   - **Price (ISK)** – whole krónur including VAT, e.g. `4990`.
   - **Sale price** – optional, must be lower than the price.
   - **Availability** *(Framboð)* – In stock, Low stock, Out of stock or Pre-order.
   - **Images** *(Myndir)* – at least one; the first image is the main image.
     Each image needs **alt text** (see section 8).
   - **Featured** *(Valin vara)* – shows it on the homepage's featured list.
   - **New** *(Ný vara)* – shows the "New" badge.
3. Click **Publish**.

The new product starts as **Pending approval** *(Bíður samþykkis)* and is
**not visible on the website yet**. It appears under **Products → Awaiting approval**.

### Approving a product (administrators only)

1. Open the product from **Awaiting approval**.
2. Check text, price, images and alt text in both languages.
3. Make sure the latest changes are **published** (approval always applies to
   the published version).
4. Click the arrow next to **Publish** and choose **Approve (server-verified)**.
   The website checks on its own server that you are an administrator, records
   who approved it and when, and the product appears within seconds.
   To reject instead, set **Approval status** to **Rejected** *(Hafnað)* and
   write the reason in **Review note**.

Only people with the Administrator role see the Approve button, and the website
server double-checks the role – changing the status field by hand is not enough
to make a product visible.

**Important – changes need a new approval.** If an approved product's text,
price, images, categories or SEO fields are changed and published, the product
is **automatically hidden** from the website until an administrator approves it
again (**Re-approve (server-verified)**). Changing stock status, featuring or
ordering does not need a new approval.

If the Approve button reports that the session has no token, ask your developer
to approve from the command line (`npm run approve`, see the developer guide).

### Taking a product off the site

Choose **Revoke approval** from the Publish menu, or set availability to
**Out of stock** if it should stay visible but not orderable.

## 6. Pages and legal texts

**Pages** *(Síður)* holds About, Contact, FAQ, Delivery and Payment. Choose the
page in the **Page** field – each page can be used only once.

**Legal drafts** *(Skilmálar – drög)* holds Terms *(Skilmálar)*, Privacy
*(Persónuvernd)* and Cookies *(Vafrakökur)*.

- Legal pages **stay drafts** until you approve them. While they are drafts the
  website shows them with a clear "draft – not yet approved" notice.
- To approve (administrators only): publish the final text, then choose
  **Approve (server-verified)** from the arrow next to **Publish**. Your name and
  the date are recorded automatically.
- Any later change to the text, title or SEO fields turns the page back into a
  draft on the website until it is approved again.
- Please have legal texts reviewed (for example by a lawyer or accountant) before approving them.

**Previewing before publishing:** open **Presentation** in the Studio's top
menu to see unpublished changes on the real website layout. A yellow
"Forskoðun á drögum" bar shows you are in preview; visitors never see drafts.

Text formatting available: Heading 2, Heading 3, normal paragraphs, bullet
lists and a **Notice** *(Athugasemd)* box (Information or Warning).

## 7. Contact information

Open **Contact info** *(Tengiliðaupplýsingar)*. Enter company name, kennitala,
email, phone, address, opening hours *(Opnunartími)* and social media links.

**Nothing from this page appears on the website until you switch on
"Verified by owner"** *(Staðfest)*. Only switch it on after checking every value.

## 8. Images and alt text

- Upload images by dragging them into an image field. Use good quality photos
  (at least 2000 px wide for the homepage hero).
- **Hotspot / crop:** click the crop icon on an image and drag the circle to the
  most important part of the picture. The website keeps that area visible when
  it crops the image for phones and product cards.
- **Alt text** *(Lýsing fyrir skjálesara)* is required. Describe what the image
  shows for people who cannot see it, e.g. "Hvítt ilmkerti í glerkrukku á
  viðarborði". Don't write "mynd af…" and don't repeat the product name only.
- All uploaded images can be browsed under **Media** *(Myndir)*.

## 9. Menu, footer and announcements

- **Navigation** *(Valmynd)*: add, remove and drag menu items. Each item links
  to a page on the site, a product or a category – links update automatically
  if a product's address changes. Links to products that are not approved are
  not shown.
- **Footer** *(Síðufótur)*: up to four link columns plus a short note.
- **Announcements** *(Tilkynningar)*: short messages such as holiday opening
  hours. Use **Show from** / **Show until** to schedule them; leave empty to
  show immediately / until you remove it.

## 10. Good to know

- Site settings, Navigation, Homepage, Footer, Delivery info and Contact info
  exist only once and cannot be deleted or duplicated – that is on purpose.
- If something looks wrong on the website after publishing, wait a few seconds
  and reload. If it is still wrong, contact your developer.
- Never share your login. Invite additional people under sanity.io/manage → Members instead.
