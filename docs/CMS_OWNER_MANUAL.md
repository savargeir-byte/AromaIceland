# Aroma Iceland – content manual for the shop owner (V3)

This guide explains how to change the website's text, images and products
yourself. You do not need any technical knowledge.

- The editor is in Icelandic. Words in *(italics in parentheses)* are the
  Icelandic labels you will see on screen.
- A shorter, step-by-step version in Icelandic, with screenshots, is in
  [OWNER_QUICK_START_IS.md](OWNER_QUICK_START_IS.md).
- The same steps, in brief, are inside the editor under **Help** *(Hjálp)*.

---

## 1. Opening the editor

1. Go to **your website address + `/studio`**, for example `https://<your domain>/studio`.
   - Before launch, the address is `https://aroma-iceland.vercel.app/studio`.
   - Always use the main website address, never a preview link a developer
     sends you. Approvals made on a preview link are not valid on the website
     (see section 5).
2. Sign in with the account you were invited with (Google, GitHub or e-mail).
3. You always land on the **Overview** *(Yfirlit)*.

The menu along the top:

| Menu item | What it is for |
| --- | --- |
| **Overview** *(Yfirlit)* | Shortcuts to common tasks, status cards and a list of what needs attention |
| **Products** *(Vörur)* | Search, filter, edit, archive and approve products |
| **Content** *(Efni)* | Homepage, pages, categories, menu, footer, announcements, FAQ, contact, delivery and settings |
| **Media library** *(Myndasafn)* | Upload images, record their source and see where each is used |
| **Translations** *(Þýðingar)* | Everything that is missing English text |
| **SEO** | Pages and products missing a search-engine title or description |
| **Preview** *(Forskoðun)* | The website with your unpublished changes |
| **Help** *(Hjálp)* | Short instructions for common tasks |

Administrators also see **GROQ (developers)** and **Releases**. You do not need them.

### English words you will still see

A few buttons come from the Sanity editor itself and are always in English:

| Button | Meaning |
| --- | --- |
| **Publish** | Make the change live |
| **Draft** / **Published** | Unpublished / live version |
| **Discard changes** | Throw away unpublished changes |
| **History** (clock icon) | Earlier versions of the document |
| **Restore** | Bring back an earlier version |
| **Add item** | Add a row to a list |
| **Generate** | Create the web address from the name |
| **Upload** / **Select** | Add an image from your computer / choose one already in the media library |
| **Replace** / **Crop** | Swap an image / crop it and set its focus point |

Sanity sometimes shows advertising pop-ups, such as "You got a free upgrade!".
Close them with **Got it**. They cannot be switched off.

## 2. The Overview

- **Shortcuts** *(Flýtileiðir)*:
  - New product
  - Edit content
  - Upload images
  - Edit homepage
  - Categories
  - Menu
  - Preview the site
  - Translations
  - Contact info
- **Status cards**:
  - products on the site
  - awaiting review
  - published documents
  - drafts
  - archived
  - missing images
  - missing translations
  - all products

  The "awaiting review" number is an estimate. The website server makes the
  final decision on what is shown.
- **Needs attention** *(Þarfnast athygli)*, **Recently edited** and **Recently
  published**. Click a row to open the document.
- **Open the website** *(Opna vefinn)* opens the live site in a new tab.

## 3. Two languages

Every text field has two boxes side by side:

- **Icelandic** is required. The document cannot be published without it.
- **English** is recommended. If it is empty, the English website shows the
  Icelandic text. A yellow **Missing English translation** *(Vantar enska
  þýðingu)* badge reminds you.

**Translations** *(Þýðingar)* lists every document with missing English.
**Open and translate** *(Opna og þýða)* opens it.

## 4. Saving and publishing

- The editor saves your changes automatically as a **draft**. Visitors do **not** see drafts.
- Click **Publish** at the bottom right to make the change live. Once the
  automatic refresh (the Sanity webhook) is set up, the website updates within
  a few seconds; reload the page to see it. Until then, the change appears
  after the developer's next deployment.
- **Published means public.** Everything you publish can be read by anyone
  through Sanity's API, even if the website hides it (for example a product
  awaiting approval). Drafts stay private. Never put confidential information
  in any document.
- A red message means something required is missing, for example Icelandic
  text or an image description. Fix it and publish again.
- **Preview** *(Forskoðun)* shows the site with your drafts before you publish:
  - Switch between desktop and phone at the top.
  - Click a text in the preview to open it in the editor.
  - Visitors never see the preview.
  - Preview needs a valid preview key (a Sanity **Viewer** token). The current
    one no longer works, so ask your developer to create a new one
    ([SANITY_GUIDE.md](SANITY_GUIDE.md) §3) if the preview shows an error.

## 5. Products

### Finding and editing a product

1. Click **Products** *(Vörur)*.
2. Narrow the list:
   - Type part of the name, web address or category in the search box.
   - Choose a category.
   - Choose a status: *All products · On the website · Awaiting review · With
     unpublished changes · Rejected · Archived*.
   - Tick **Missing translation** or **Missing image**.
   - **Clear filters** *(Hreinsa síur)* shows everything again.
3. **Table** / **Images** *(Tafla / Myndir)* switches between a list and a picture grid.
   There are 24 products per page.
4. Each row shows what is missing (image, translation, review, web address).
5. Click **Edit** *(Breyta)*. The product opens with these tabs:
   - **General** *(Almennt)*
   - **Images** *(Myndir)*
   - **Categories** *(Flokkar)*
   - **Price and availability** *(Verð og framboð)*
   - **Translations** *(Þýðingar)*
   - **SEO**
   - **Review and publishing** *(Yfirferð og birting)*
6. Make your changes and click **Publish**.

### Adding a product

1. Click **New product** *(Ný vara)*, on the Overview or in Products.
2. **General**:
   - Enter the **Product name** *(Heiti vöru)* and **Short description**
     *(Stutt lýsing)* in Icelandic, and in English if possible.
   - Open **Advanced** *(Ítarlegt)* and click **Generate** next to **Web address**
     *(Vefslóð)*.
   - Do not change the web address once the product is live. Old links would break.
3. **Images**: add at least one. The first image is the main image. Each image
   needs an **Image description (for screen readers)** *(Lýsing myndar (fyrir
   skjálesara))*.
4. **Categories**: choose at least one.
5. **Price and availability**:
   - **Price (ISK)** *(Verð (kr.))* is in whole krónur including VAT, e.g. `4990`.
   - **Sale price** *(Tilboðsverð)* is optional and must be lower than the price.
   - **Availability** *(Framboð)* is one of *In stock · Few left · Sold out · Pre-order*.
6. Optionally tick **Featured** *(Valin vara)*, for the homepage list, and
   **New** *(Ný vara)*, for the "New" badge.
7. Click **Publish**.

A new product is **not visible on the website** until an administrator approves it.

### Duplicating a product

Open the product and choose the arrow next to **Publish** → **Duplicate
(without approval)** *(Afrita (án samþykkis))*.

The copy is a draft with **no web address and no approval**. Rename it, click
**Generate** for the web address, publish it and have it approved.

### Taking a product off the website (archive)

1. In **Products**, click the archive icon on the product's row: **Archive**
   *(Setja í geymslu)*.
2. Confirm. The product disappears from the website. **Nothing is deleted.**
3. To bring it back, filter by **Archived** *(Í geymslu)* and click **Unarchive**
   *(Taka úr geymslu)*. It reappears if its approval is still valid.

If a product should stay visible but not be available, set **Availability**
to **Sold out** instead.

## 6. Approval (administrators only)

Products and legal pages appear on the website only after an **administrator**
approves them.

- The website server itself checks that you are an administrator.
- It records who approved and when.
- It binds the approval to the exact published content.

Editors do not see the approval buttons. Changing the status field by hand
never makes a product visible.

Approval decides only what the **website shows**. It does not make a
published product secret (see section 4: published means public).

### Approving one product

1. Open the product. Check text, price, images and image descriptions in both languages.
2. If you changed anything, click **Publish** first. Approval always applies to
   the **published** version, so the button is disabled while unpublished changes exist.
3. Click the arrow next to **Publish** → **Approve (server-verified)**
   *(Samþykkja (staðfest á vefþjóni))*.
4. "Approved. The website updates shortly." confirms it worked.

### Approving many products at once

1. In **Products**, choose the status **Awaiting review**.
2. Tick the products, or click **Select all eligible on this page** *(Velja
   allar gjaldgengar á síðunni)*.
   - Only published products without unpublished changes are eligible.
   - Archived and rejected products are not eligible.
3. Click **Approve selected (n)** *(Samþykkja valdar)*, then **Approve n** in the dialog.
4. The dialog lists each product in green (approved) or red (failed, with the
   reason). Click **Close** *(Loka)*.

### Rejecting a product

1. Open the product → **Review and publishing**.
2. Set **Approval status** *(Staða samþykkis)* to **Rejected** *(Hafnað)*.
3. Write the reason in **Review note** *(Athugasemd við yfirferð)*.
4. Click **Publish**.

### Important rules

- **Changes need a new approval.** If an approved product's text, price,
  images, categories or SEO fields are changed and published, the product is
  **hidden automatically** until it is approved again (**Re-approve**
  *(Endursamþykkja)*).
  - Changing availability, *Featured* or *New* does not need a new approval.
- **Revoke approval** *(Afturkalla samþykki)*, in the same menu, removes a
  product from the website immediately.
- Always approve on the **main website address**. An approval made on a
  preview link or on a developer's computer is signed by that server, is not
  valid on the live website, and hides the product.
- If the approve button says the session has no access key, sign out and in
  again. If that does not help, ask your developer.

## 7. Images (Media library)

### Uploading and describing images

1. Open **Media library** *(Myndasafn)*.
2. Drag images into the window, or click **Upload images** *(Hlaða upp
   myndum)*. Several at once is fine.
3. Sanity stores each identical file only once.
4. Click an image to:
   - record its **Title** and **Author / source and rights** *(Höfundur /
     uppruni og réttindi)*, then click **Save details** *(Vista upplýsingar)*
   - see **Where is the image used?** *(Hvar er myndin notuð?)*
   - **Open full size**

> **Image descriptions for the website.** The "Image description (alt text)"
> field in the Media library is a note for the library only, and it is in one
> language.
>
> The website uses the **Image description (for screen readers)** that
> belongs to the image inside each product, category or page, in Icelandic
> and English. Fill that in where the image is used.
>
> Describe what the image shows, e.g. "Fjólublá flaska á svörtum grunni".

### Changing, cropping and ordering images

1. Open the product or page and click the image.
2. Choose **Replace** to swap the image. You can drag a file from your computer
   onto the image field, click **Upload**, or click **Select** to choose an
   image already in the media library.
3. Choose **Crop** to crop the image and drag the circle to its most important
   part. The website keeps that part visible on phones and product cards.
4. Change the order by dragging images in the **Images** field. The first
   image is the main image.
5. Click **Publish**. An approved product then needs re-approval.

### Deleting images

- Only images that are **not used anywhere** can be deleted. Used images show
  "In use – cannot be deleted".
- **Deleting is permanent.** If in doubt, remove the image from the document instead.
- Use good-quality photos, at least 2000 px wide for the homepage, and only
  images you have the right to use.

## 8. The homepage

Open **Content → Homepage** *(Efni → Forsíða)*, or **Edit homepage** on the Overview.

### Main image *(Aðalmynd)*: the top of the homepage

- **Scenes** *(Senur)*: one to four scenes that change smoothly.
  - Each scene has:
    - a small heading
    - a heading
    - a description
    - a main and a secondary button
    - a background image for desktop and for phone
  - **Floating image layers** *(Fljótandi myndlög)* float over the
    background. Each layer is an approved image (transparent PNG/WebP works
    best) or a built-in illustration.
  - For each layer, choose its **Position**, **Depth** and **Size** from fixed
    options, and optionally **Hide on phone**.
  - The fixed positions make sure layers never cover the heading.
- Drag scenes to reorder them. The first scene is shown first.
- **Motion** *(Hreyfing)*:
  - Switch off **Motion enabled** to show only the first scene, still.
  - Visitors who asked their device for reduced motion always get the still version.
  - You can also choose the motion style, speed and seconds per scene.
- **Background video** is optional: an MP4 or WebM file plus a poster image.

### Homepage sections *(Hlutar forsíðu)*: everything below

- Drag a section up or down to change the order. The order in the list is the
  order on the homepage.
- Switch off **Visible on homepage** *(Sýnilegt á forsíðu)* to hide a section
  without deleting it.
- **Add item** adds a section. Choose its **Section type** *(Tegund hluta)*.
- **Layout** *(Útlit)* offers preset layouts and lighting only. The editor
  cannot add code or custom styles to the website, on purpose.
- Image-grid sections have **Image tiles** *(Myndreitir)*. Each tile has a
  title, text, a link and a tile size, and also:
  - an image, and optionally a separate image for phones and a foreground image
  - how dark the shading over the image is (overlay strength)
  - where the text sits on the image (text placement) and the tile's shape (aspect)
  - a switch to show or hide the tile

  The text is always real website text over the image, never part of the image.

The tile and hero images delivered with the site are original artwork made
for Aroma Iceland (listed in [IMAGE_INVENTORY.md](IMAGE_INVENTORY.md)). You
can replace any of them.

Check the result in **Preview**, then click **Publish**.

### Changing the homepage tiles

- **Replace a tile image:** open the tile in **Image tiles**, click its image,
  choose **Replace**, then drag in a file, click **Upload**, or click **Select**
  to pick one from the media library. Click **Crop** to crop it and drag the
  circle to the most important part. Fill in the image description.
- **Hide a tile:** switch off the tile's show/hide switch. Nothing is deleted;
  switch it on again to bring the tile back.
- **Reorder tiles:** drag a tile up or down in the **Image tiles** list. The
  order in the list is the order on the homepage.
- Check the result in **Preview**, then click **Publish**. The change appears
  on the website after Publish, within seconds once the automatic refresh
  (webhook) is set up.

## 9. Pages, legal texts, menu, footer and more

Everything below is under **Content** *(Efni)*.

- **Pages** *(Síður)*:
  - About, Contact, FAQ, Delivery and Payment.
  - Choose the page type in the **Page** field. Each type can be used only once.
- **Legal pages** *(Lagalegar síður (drög), under Ítarlegt)*:
  - Terms, Privacy and Cookies.
  - They stay **drafts** on the website, with a clear notice and hidden from
    search engines, until an administrator approves them, just like a product.
  - Have legal texts reviewed (e.g. by a lawyer or accountant) before approving.
- **Categories** *(Flokkar)*:
  - Each category has a name, description, image and order.
  - A lower **Order** *(Röð)* appears first.
- **Menu** *(Valmynd)*:
  - Drag items to reorder them.
  - Links point to a page, product or category and update automatically if a
    web address changes.
  - Links to unapproved products are not shown.
- **Footer** *(Síðufótur)*: link columns and an optional short text.
- **Announcements** *(Tilkynningar)*:
  - Short messages, such as holiday opening hours.
  - Use **Show from** / **Show until** to schedule them.
- **FAQ** *(Algengar spurningar)*, **Delivery** *(Afhending)* and **Settings**
  *(Stillingar)*: shop name, tagline and default search text.

Text formatting available in pages: Heading 2, Heading 3, paragraphs, bullet
lists and a **Notice** box (information or warning).

## 10. Contact information

Open **Content → Contact information** *(Tengiliðaupplýsingar)* and enter:

- company name and kennitala
- e-mail and phone
- address and opening hours
- social media links

**Nothing from this page appears on the website until you switch on
"Verified by owner"** *(Staðfest af eiganda)*. Only switch it on after
checking every value.

## 11. Fixing mistakes

| Problem | What to do |
| --- | --- |
| Unpublished changes you do not want | Arrow next to **Publish** → **Discard changes** |
| A published change was wrong | Clock icon (**History**) → choose a version → **Restore** → **Publish**. An approved product then needs re-approval, unless it matches the approved version exactly. |
| A product must disappear now | Archive it (section 5) or **Revoke approval** |
| The website looks wrong after publishing | Wait a few seconds and reload. If it is still wrong, contact your developer. |
| A lot of content is wrong | Restore from a backup: [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) |

## 12. Accounts, people and costs

- **You own and pay for the accounts directly**:
  - GitHub (the code)
  - Vercel Pro (hosting)
  - Sanity (content and images)
  - the domain

  No monthly fees go to the developer.
- **Invite people** under sanity.io/manage → **Members**. Never share your login.
  - Give other people the **Editor** role.
  - Only **Administrators** can approve.
- **Costs.** This manual deliberately quotes no prices.
  - Check the current prices at <https://vercel.com/pricing> and
    <https://www.sanity.io/pricing>, and the domain renewal fee.
  - Set a monthly limit with e-mail alerts in Vercel (**Spend Management**;
    see [DEPLOYMENT_VERCEL.md](DEPLOYMENT_VERCEL.md) §10).
  - Sanity stays on the **Free** plan (your decision of 8 December 2026). No
    paid plan is needed.
- **Backups**: Sanity Free keeps document history but no other automatic
  backups. Export the content once a month and before big changes
  ([BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md)).
- Turn on two-step login (2FA) on every account.

## 13. Good to know

- **Single documents.** Homepage, Menu, Footer, Settings, Delivery and Contact
  information exist only once and cannot be deleted or duplicated. That is on purpose.
- **No orders or payments.** The website does not take orders or payments.
  The "bag" is only a list in the visitor's own browser.
- **Editing on a phone.** The editor works on a phone, but larger edits,
  especially the homepage, are easier on a computer.
