import { Link } from 'react-router-dom';

import ContentPage from '../../components/content/ContentPage.jsx';
import { site } from '../../config/site.js';

/* EDIT THIS PAGE. It is written to be true of the shop as built — no
   founding dates, founders, awards or customer counts — so that nothing
   on it is invented. Replace it with your own story when you have one;
   a real story beats a polished generic one. */

const sections = [
  {
    id: 'name',
    title: 'Why “sillage”',
    body: (
      <p>
        <em>Sillage</em> is the French word for the wake a boat leaves on the water. In
        perfumery it means the trail a fragrance leaves in a room after the wearer has
        walked through it. It is the part of a scent other people remember, and the part
        that is hardest to judge from a description alone.
      </p>
    ),
  },
  {
    id: 'what',
    title: 'What we do',
    body: (
      <>
        <p>
          We are a fragrance shop and nothing else: niche and luxury perfume, attars and
          perfume oils, chosen house by house rather than stocked by the catalogue.
        </p>
        <p>
          Every product page describes how a scent opens, settles and dries down, how
          long it lasts and how far it projects, so you can narrow a choice down before
          you smell anything. Where we can, we offer a{' '}
          <Link to="/shop/samples">discovery vial</Link>, so you can wear a scent for a
          day before committing to a bottle.
        </p>
      </>
    ),
  },
  {
    id: 'principles',
    title: 'What we hold ourselves to',
    body: (
      <ul>
        <li>
          <strong>Genuine stock only</strong>, from brands, their authorised distributors
          or official importers. <Link to="/authenticity">How we guarantee it.</Link>
        </li>
        <li>
          <strong>Honest delivery promises.</strong> Fragrance has to travel by road, so we
          quote realistic times rather than fast ones.{' '}
          <Link to="/shipping">Shipping details.</Link>
        </li>
        <li>
          <strong>Plain prices.</strong> Every price includes GST, and the MRP is shown next
          to it.
        </li>
        <li>
          <strong>Try before you commit.</strong> Samples first, full bottles when you are
          sure.
        </li>
      </ul>
    ),
  },
  {
    id: 'where',
    title: 'Where we are',
    body: (
      <p>
        We are based in {site.address}, and ship across India. Questions are welcome:{' '}
        <Link to="/contact">get in touch</Link>.
      </p>
    ),
  },
];

export default function About() {
  return (
    <ContentPage
      eyebrow="About"
      title="Our story"
      intro="A shop for people who care how a fragrance wears, not just how it is marketed."
      description={`${site.name} is an Indian fragrance shop for niche and luxury perfume, attars and perfume oils, with discovery vials so you can try before you buy.`}
      sections={sections}
    />
  );
}
