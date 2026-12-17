import { useState } from 'react';
import toast from 'react-hot-toast';

/**
 * Footer sign-up form. Rendered only when site.newsletterEnabled is true.
 *
 * NOT CONNECTED YET. It used to confirm "check your inbox" without sending
 * anything anywhere. Before enabling it, wire onSubmit to a real endpoint
 * (e.g. POST /api/newsletter, or your email provider's API) and record
 * consent — under the DPDP Act a marketing list needs it.
 */
export default function NewsletterForm() {
  const [email, setEmail] = useState('');

  const handleSubscribe = (e) => {
    e.preventDefault();
    toast.error('Sign-up is not available yet.');
  };

  return (
    <form className="ft-news" onSubmit={handleSubscribe}>
      <label htmlFor="ft-email" className="u-eyebrow">New houses, first</label>
      <div className="ft-news-row">
        <input
          id="ft-email"
          type="email"
          required
          autoComplete="email"
          className="ft-news-input"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="btn btn--primary">Join</button>
      </div>
    </form>
  );
}
