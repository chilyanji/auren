import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Heart, LogOut, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';

import AddressSelect from '../../components/checkout/AddressSelect.jsx';
import FormField from '../../components/common/FormField.jsx';
import Breadcrumbs from '../../components/common/Breadcrumbs.jsx';
import Spinner from '../../components/common/Spinner.jsx';

import { useAuth } from '../../context/AuthContext.jsx';
import { addressService } from '../../services/order.service.js';
import { useSeo } from '../../hooks/useSeo.js';
import '../../components/checkout/Checkout.css';

export default function Account() {
  useSeo({ title: 'My account', noindex: true });
  const { user, updateProfile, logout } = useAuth();

  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [errors, setErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState([]);
  const [defaultId, setDefaultId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) setProfile({ name: user.name ?? '', phone: user.phone ?? '' });
  }, [user]);

  const load = useCallback(async () => {
    const data = await addressService.list();
    setAddresses(data.addresses);
    setDefaultId(data.addresses.find((a) => a.isDefault)?._id ?? null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    load()
      .catch(() => { if (!cancelled) setAddresses([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [load]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setErrors({});
    try {
      await updateProfile(profile);
      toast.success('Profile updated');
    } catch (err) {
      if (err.details?.length) {
        setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      } else {
        toast.error(err.message ?? 'Could not update your profile');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  /* On this page the radio selects the DEFAULT address rather than a
     delivery address for one order, so it writes through to the server. */
  const chooseDefault = async (id) => {
    setBusy(true);
    try {
      const data = await addressService.setDefault(id);
      setAddresses(data.addresses);
      setDefaultId(id);
    } catch (err) {
      toast.error(err.message ?? 'Could not set the default address');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner full label="Loading your account" />;

  return (
    <div className="container section">
      <Breadcrumbs trail={[{ label: 'Home', to: '/' }, { label: 'My account' }]} />

      <header className="ct-head">
        <h1>My account</h1>
        <p className="u-muted">{user?.email}</p>
      </header>

      <div className="ac-links">
        <Link to="/account/orders" className="ac-link"><Package size={16} strokeWidth={1.5} /> My orders</Link>
        <Link to="/wishlist" className="ac-link"><Heart size={16} strokeWidth={1.5} /> Wishlist</Link>
        <button type="button" className="ac-link" onClick={logout}>
          <LogOut size={16} strokeWidth={1.5} /> Sign out
        </button>
      </div>

      <div className="ck-body">
        <div className="ck-main">
          <section className="ck-step">
            <h2 className="ck-step-title"><span>1</span> Your details</h2>
            <form onSubmit={saveProfile} className="ac-form" noValidate>
              <div className="af-grid">
                <FormField label="Full name" name="name" value={profile.name}
                           onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                           error={errors.name} autoComplete="name" required />
                <FormField label="Mobile" name="phone" value={profile.phone}
                           onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                           error={errors.phone} autoComplete="tel"
                           inputMode="numeric" maxLength={10} />
              </div>
              <button type="submit" className="btn btn--primary" disabled={savingProfile}>
                {savingProfile ? 'Saving…' : 'Save changes'}
              </button>
            </form>
          </section>

          <section className="ck-step">
            <h2 className="ck-step-title"><span>2</span> <MapPin size={15} strokeWidth={1.6} /> Address book</h2>
            <p className="u-muted ac-hint">The selected address is used by default at checkout.</p>
            <AddressSelect
              addresses={addresses}
              selectedId={defaultId}
              onSelect={chooseDefault}
              onAdd={async (payload) => {
                setBusy(true);
                try {
                  const data = await addressService.add(payload);
                  setAddresses(data.addresses);
                  setDefaultId(data.addresses.find((a) => a.isDefault)?._id ?? null);
                  toast.success('Address saved');
                } finally { setBusy(false); }
              }}
              onRemove={addresses.length > 1 ? async (id) => {
                setBusy(true);
                try {
                  const data = await addressService.remove(id);
                  setAddresses(data.addresses);
                  setDefaultId(data.addresses.find((a) => a.isDefault)?._id ?? null);
                } catch (err) {
                  toast.error(err.message ?? 'Could not remove address');
                } finally { setBusy(false); }
              } : null}
              busy={busy}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
