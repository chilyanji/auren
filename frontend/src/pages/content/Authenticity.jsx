import { Link } from 'react-router-dom';

import ContentPage, { Note } from '../../components/content/ContentPage.jsx';
import { site } from '../../config/site.js';

const sections = [
  {
    id: 'promise',
    title: 'Our promise',
    body: (
      <>
        <p>
          Every fragrance we sell is genuine and comes from the brand itself, its
          authorised distributor in India, or its official importer. We do not buy from
          grey-market resellers, and we do not sell copies, &ldquo;inspired by&rdquo;
          versions or refilled bottles.
        </p>
        <p>
          Each product page lists the manufacturer, the importer for imported goods, the
          country of origin and a consumer-care contact, as Indian packaging law requires.
        </p>
      </>
    ),
  },
  {
    id: 'testers',
    title: 'Testers',
    body: (
      <p>
        Occasionally we list testers: genuine bottles that a house supplies to shops for
        customers to try. They usually come in a plain box or without a cap. A tester is
        always labelled as one on its product page and is never sold as retail stock.
      </p>
    ),
  },
  {
    id: 'check',
    title: 'Checking a bottle yourself',
    body: (
      <>
        <ul>
          <li>
            <strong>Batch code.</strong> Most houses print or etch a code on the base of
            the box and the bottle. The two should match.
          </li>
          <li>
            <strong>Packaging.</strong> Printing should be sharp and evenly aligned, with
            no spelling mistakes; cellophane, where used, is tight and neatly folded.
          </li>
          <li>
            <strong>Atomiser.</strong> A genuine spray gives an even mist, not a jet or
            drips.
          </li>
          <li>
            <strong>Mandatory label.</strong> Bottles sold in India carry an importer or
            manufacturer address, the MRP and the net quantity.
          </li>
        </ul>
        <Note>
          Batch-to-batch differences are normal. Natural ingredients vary from harvest to
          harvest and houses reformulate from time to time, so the same fragrance can smell
          slightly different between batches. That is not a sign of a fake.
        </Note>
      </>
    ),
  },
  {
    id: 'storage',
    title: 'Why a scent can change after purchase',
    body: (
      <p>
        Heat, light and air break fragrance down, and the top notes go first. Kept in a
        hot car or a steamy bathroom, a bottle can turn flat or sharp within months. Our{' '}
        <Link to="/guide#storage">fragrance guide</Link> explains how to store perfume so
        it lasts.
      </p>
    ),
  },
  {
    id: 'concern',
    title: 'If you have a concern',
    body: (
      <p>
        Write to <a href={`mailto:${site.email}?subject=${encodeURIComponent('Authenticity query')}`}>{site.email}</a>{' '}
        with your order number and photos of the box base, the bottle base and the batch
        code. We will check it against our supplier records and, where needed, with the
        brand. If we cannot confirm an item is genuine, we will take it back and refund it
        in full, whether it has been opened or not.
      </p>
    ),
  },
];

export default function Authenticity() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Authenticity guarantee"
      intro="Genuine fragrance only, from the brand, its authorised distributor or its official importer."
      description={`${site.name} sells only genuine fragrance from brands, authorised distributors and official importers. How to check a bottle, and what to do if you have a concern.`}
      sections={sections}
    />
  );
}
