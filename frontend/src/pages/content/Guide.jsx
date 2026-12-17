import { Link } from 'react-router-dom';

import ContentPage, { Note } from '../../components/content/ContentPage.jsx';
import { families } from '../../data/families.js';

/* Concentration ranges vary by house and are not regulated, so they are
   given as typical ranges, never as rules. */
const CONCENTRATIONS = [
  { name: 'Parfum / Extrait', oil: 'about 20–30%+', wear: 'Richest and closest to the skin; often the longest-lasting.' },
  { name: 'Eau de Parfum (EDP)', oil: 'about 15–20%', wear: 'The everyday balance of strength and projection.' },
  { name: 'Eau de Toilette (EDT)', oil: 'about 5–15%', wear: 'Lighter and brighter; suited to heat and daytime.' },
  { name: 'Eau de Cologne (EDC)', oil: 'about 2–5%', wear: 'A fresh splash; fades within a couple of hours.' },
  { name: 'Body mist', oil: 'about 1–3%', wear: 'A light veil, meant to be reapplied.' },
  { name: 'Attar / perfume oil', oil: 'oil-based, no alcohol', wear: 'Concentrated and close-wearing; long-lasting on skin.' },
];

const sections = [
  {
    id: 'concentration',
    title: 'Concentration: why the same scent comes in several strengths',
    body: (
      <>
        <p>
          The name on the bottle tells you roughly how much perfume oil is dissolved in
          alcohol. More oil usually means a richer, longer-lasting scent, but not always a
          louder one, and the same fragrance can smell noticeably different as an EDT and
          an EDP.
        </p>
        <div className="cp-table-wrap">
          <table>
            <caption>Typical ranges. They vary by house and are not fixed by law.</caption>
            <thead>
              <tr><th scope="col">Type</th><th scope="col">Perfume oil</th><th scope="col">How it wears</th></tr>
            </thead>
            <tbody>
              {CONCENTRATIONS.map((c) => (
                <tr key={c.name}><th scope="row">{c.name}</th><td>{c.oil}</td><td>{c.wear}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    ),
  },
  {
    id: 'notes',
    title: 'Notes: how a fragrance unfolds',
    body: (
      <>
        <p>
          A fragrance is built in layers that evaporate at different speeds. Each product
          page shows them as a pyramid.
        </p>
        <ul>
          <li>
            <strong>Top notes</strong> are what you smell first: citrus, light herbs, airy
            spices. They are bright and gone within about the first 15 to 30 minutes.
          </li>
          <li>
            <strong>Heart notes</strong> appear as the top fades and carry the character of
            the scent for the next few hours: florals, spices, green notes.
          </li>
          <li>
            <strong>Base notes</strong> are the drydown: woods, resins, musk, vanilla and
            amber. They last longest, sometimes into the next day.
          </li>
        </ul>
        <Note>
          Judge a fragrance by its heart and base, not its first spray. Many people buy on
          the top notes and are surprised an hour later.
        </Note>
      </>
    ),
  },
  {
    id: 'families',
    title: 'Fragrance families',
    body: (
      <>
        <p>
          Families group scents by their dominant character. If you love one fragrance,
          others in its family are a good place to look next.
        </p>
        <dl className="cp-facts">
          {families.map((f) => (
            <FamilyRow key={f.key} family={f} />
          ))}
        </dl>
      </>
    ),
  },
  {
    id: 'performance',
    title: 'Longevity, projection and sillage',
    body: (
      <ul>
        <li><strong>Longevity</strong>: how long a scent stays detectable on your skin.</li>
        <li><strong>Projection</strong>: how far it radiates from you while you wear it.</li>
        <li>
          <strong>Sillage</strong>: the trail it leaves behind when you move. Our product
          pages rate it from intimate to enormous.
        </li>
      </ul>
    ),
  },
  {
    id: 'choosing',
    title: 'Choosing a fragrance',
    body: (
      <ol className="cp-steps">
        <li>Start with a <Link to="/shop/samples">sample</Link>. Paper strips only show the opening; skin tells you the rest.</li>
        <li>Test on clean, unscented skin, such as the inside of the wrist or elbow.</li>
        <li>Wait at least 30 minutes, and ideally wear it for a day, before you decide.</li>
        <li>Try no more than three or four at a time; your nose tires quickly.</li>
        <li>Your skin, the season and even what you eat change how a scent wears, so it can differ on you from a friend.</li>
      </ol>
    ),
  },
  {
    id: 'applying',
    title: 'Applying it',
    body: (
      <>
        <ul>
          <li>Spray on pulse points (neck, wrists, inner elbows) where warmth helps it diffuse.</li>
          <li>Do not rub your wrists together: it crushes the top notes and speeds up the drydown.</li>
          <li>Fragrance lasts longer on moisturised skin; an unscented lotion first helps.</li>
          <li>Attars and oils need only a drop or two; dab, do not rub.</li>
        </ul>
        <Note tone="warn">
          Perfume is flammable and is for external use only. Keep it away from flames,
          eyes and children, and patch-test first if you have sensitive skin. Some oils and
          coloured perfumes can mark delicate fabrics, so test on a hidden seam.
        </Note>
      </>
    ),
  },
  {
    id: 'storage',
    title: 'Storing perfume so it lasts',
    body: (
      <>
        <p>
          Heat, light and air are what spoil fragrance. In an Indian summer, where you keep
          a bottle matters more than almost anything else.
        </p>
        <ul>
          <li>Keep bottles in a cool, dark place, such as a cupboard or a drawer, in their box if you can.</li>
          <li>Avoid the bathroom: heat and humidity swing every day.</li>
          <li>Never leave perfume in a parked car or on a sunny windowsill.</li>
          <li>Keep the cap on to limit air exposure.</li>
        </ul>
        <p>
          Stored well, most fragrances keep for years. A scent that has turned smells sour
          or sharp at the opening, or has visibly darkened.
        </p>
      </>
    ),
  },
];

function FamilyRow({ family }) {
  return (
    <>
      <dt>
        <Link to={`/shop?family=${family.key}`}>{family.label}</Link>
      </dt>
      <dd>{family.note}</dd>
    </>
  );
}

export default function Guide() {
  return (
    <ContentPage
      eyebrow="Guide"
      title="Fragrance guide"
      intro="Concentrations, notes, families and how to choose, wear and store perfume, explained plainly."
      description="A plain-English fragrance guide: Parfum vs EDP vs EDT, top, heart and base notes, fragrance families, how to test a perfume, apply it and store it in Indian heat."
      sections={sections}
    />
  );
}
