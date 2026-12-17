import {
  LONGEVITY_SCALE, SILLAGE_SCALE, LONGEVITY_LABEL, SILLAGE_LABEL,
  SEASON_LABEL, OCCASION_LABEL, labelFor,
} from '../../utils/labels.js';
import './ScentProfile.css';

function Meter({ title, value, caption }) {
  return (
    <div className="sp-meter">
      <div className="sp-meter-head">
        <span className="u-eyebrow">{title}</span>
        <span className="sp-caption">{caption}</span>
      </div>
      <div
        className="sp-track"
        role="meter"
        aria-valuenow={value}
        aria-valuemin={1}
        aria-valuemax={4}
        aria-label={`${title}: ${caption}`}
      >
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`sp-seg${i <= value ? ' is-on' : ''}`} />
        ))}
      </div>
    </div>
  );
}

export default function ScentProfile({ performance, season, occasion }) {
  return (
    <div className="sp-root">
      <Meter
        title="Longevity"
        value={LONGEVITY_SCALE[performance.longevity] ?? 0}
        caption={labelFor(LONGEVITY_LABEL, performance.longevity)}
      />
      <Meter
        title="Sillage"
        value={SILLAGE_SCALE[performance.sillage] ?? 0}
        caption={labelFor(SILLAGE_LABEL, performance.sillage)}
      />

      <div className="sp-tags">
        <div>
          <p className="u-eyebrow">Best in</p>
          <div className="sp-chips">
            {season.map((s) => <span key={s} className="sp-chip">{labelFor(SEASON_LABEL, s)}</span>)}
          </div>
        </div>
        <div>
          <p className="u-eyebrow">Wear it for</p>
          <div className="sp-chips">
            {occasion.map((o) => <span key={o} className="sp-chip">{labelFor(OCCASION_LABEL, o)}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}