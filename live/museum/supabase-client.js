/* Supabase data layer: auth, profiles, avatars, favorites, reservations. */
(function (global) {
  'use strict';

  const AVATAR_BUCKET = 'avatars';
  const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
  const PROFILE_SELECT = [
    'id',
    'display_name',
    'full_name',
    'avatar_url',
    'email',
    'address_line1',
    'address_line2',
    'city',
    'region',
    'postal_code',
    'country',
    'cardholder_name',
    'card_brand',
    'card_last4',
    'card_exp_month',
    'card_exp_year',
    'updated_at'
  ].join(', ');

  if (!global.supabase || !global.SUPABASE_URL || !global.SUPABASE_ANON_KEY) {
    console.error('Supabase SDK or config missing. Load supabase-js and supabase-config.js first.');
    global.MuseumDB = null;
    return;
  }

  const client = global.supabase.createClient(global.SUPABASE_URL, global.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  let currentUser = null;
  let currentProfile = null;
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => {
      try { fn({ user: currentUser, profile: currentProfile }); }
      catch (e) { console.error(e); }
    });
  }

  async function loadProfile(userId) {
    if (!userId) {
      currentProfile = null;
      return null;
    }
    const { data, error } = await client
      .from('profiles')
      .select(PROFILE_SELECT)
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.error('loadProfile', error);
      currentProfile = null;
      return null;
    }
    currentProfile = data;
    return data;
  }

  async function refreshSession() {
    const { data: { session } } = await client.auth.getSession();
    currentUser = session ? session.user : null;
    await loadProfile(currentUser && currentUser.id);
    notify();
    return { user: currentUser, profile: currentProfile };
  }

  client.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session ? session.user : null;
    await loadProfile(currentUser && currentUser.id);
    notify();
  });

  function detectCardBrand(digits) {
    if (/^4/.test(digits)) return 'Visa';
    if (/^5[1-5]/.test(digits) || /^2(2[2-9]|[3-6]|7[01])/.test(digits)) return 'Mastercard';
    if (/^3[47]/.test(digits)) return 'American Express';
    if (/^6(?:011|5)/.test(digits)) return 'Discover';
    return 'Card';
  }

  const MuseumDB = {
    client,
    getUser() { return currentUser; },
    getProfile() { return currentProfile; },
    isSignedIn() { return !!currentUser; },
    onAuthChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    init: refreshSession,

    async signUp({ email, password, displayName }) {
      const name = String(displayName || '').trim();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: name,
            name: name,
            full_name: name
          }
        }
      });
      if (error) throw error;
      if (data.user) {
        currentUser = data.user;
        if (data.session) {
          try {
            await this.updateProfile({ displayName: name || null });
          } catch (e) {
            console.error('signUp profile', e);
          }
          await loadProfile(currentUser.id);
        }
        notify();
      }
      return data;
    },

    async signIn({ email, password }) {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      currentUser = data.user || null;
      await loadProfile(currentUser && currentUser.id);
      const meta = (currentUser && currentUser.user_metadata) || {};
      const metaName = String(meta.display_name || meta.name || meta.full_name || '').trim();
      if (metaName && currentUser) {
        const current = currentProfile && String(currentProfile.display_name || '').trim();
        const local = String(currentUser.email || '').split('@')[0];
        const isEmailLocal = local && current && current.toLowerCase() === local.toLowerCase();
        if (!current || isEmailLocal || current !== metaName) {
          try {
            await this.updateProfile({ displayName: metaName });
          } catch (e) {
            console.error('signIn profile name', e);
          }
        }
      }
      notify();
      return data;
    },

    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      currentUser = null;
      currentProfile = null;
      notify();
    },

    async updateProfile(fields) {
      if (!currentUser) throw new Error('Sign in to update your profile.');
      const patch = {
        id: currentUser.id,
        email: currentUser.email || null,
        updated_at: new Date().toISOString()
      };
      const map = {
        displayName: 'display_name',
        fullName: 'full_name',
        avatarUrl: 'avatar_url',
        addressLine1: 'address_line1',
        addressLine2: 'address_line2',
        city: 'city',
        region: 'region',
        postalCode: 'postal_code',
        country: 'country',
        cardholderName: 'cardholder_name',
        cardBrand: 'card_brand',
        cardLast4: 'card_last4',
        cardExpMonth: 'card_exp_month',
        cardExpYear: 'card_exp_year'
      };
      Object.keys(map).forEach((key) => {
        if (fields[key] !== undefined) patch[map[key]] = fields[key];
      });

      const { data, error } = await client
        .from('profiles')
        .upsert(patch, { onConflict: 'id' })
        .select(PROFILE_SELECT)
        .single();
      if (error) throw error;
      currentProfile = data;
      notify();
      return data;
    },

    /** Accepts a card number in the UI, stores only brand + last4 + expiry (never PAN/CVV). */
    async updatePaymentMethod({ cardholderName, cardNumber, expMonth, expYear, cardBrand, clear }) {
      if (!currentUser) throw new Error('Sign in to update payment details.');
      if (clear) {
        return this.updateProfile({
          cardholderName: null,
          cardBrand: null,
          cardLast4: null,
          cardExpMonth: null,
          cardExpYear: null
        });
      }

      const digits = String(cardNumber || '').replace(/\D/g, '');
      const month = Number(expMonth);
      const year = Number(expYear);
      const brand = String(cardBrand || '').trim();
      if (!brand) throw new Error('Select a card type.');
      if (digits.length < 13 || digits.length > 19) {
        throw new Error('Enter a valid card number (13–19 digits).');
      }
      if (!month || month < 1 || month > 12) throw new Error('Enter a valid expiry month.');
      if (!year || year < 2024 || year > 2100) throw new Error('Enter a valid expiry year.');

      return this.updateProfile({
        cardholderName: (cardholderName || '').trim() || null,
        cardBrand: brand,
        cardLast4: digits.slice(-4),
        cardExpMonth: month,
        cardExpYear: year
      });
    },

    async uploadAvatar(file) {
      if (!currentUser) throw new Error('Sign in to upload an avatar.');
      if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file.');
      if (file.size > MAX_AVATAR_BYTES) throw new Error('Avatar must be 2 MB or smaller.');

      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${currentUser.id}/avatar.${ext || 'jpg'}`;

      const { error: uploadError } = await client.storage
        .from(AVATAR_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' });
      if (uploadError) throw uploadError;

      const { data: pub } = client.storage.from(AVATAR_BUCKET).getPublicUrl(path);
      const avatarUrl = `${pub.publicUrl}?t=${Date.now()}`;
      return this.updateProfile({ avatarUrl });
    },

    async fetchFavorites() {
      if (!currentUser) return [];
      const { data, error } = await client
        .from('favorites')
        .select('item_id, kind')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data || []).map((row) => ({ id: row.item_id, kind: row.kind }));
    },

    async setFavorite(itemId, kind, on) {
      if (!currentUser) return;
      if (on) {
        const { error } = await client.from('favorites').upsert(
          { user_id: currentUser.id, item_id: itemId, kind },
          { onConflict: 'user_id,item_id,kind' }
        );
        if (error) throw error;
      } else {
        const { error } = await client
          .from('favorites')
          .delete()
          .eq('user_id', currentUser.id)
          .eq('item_id', itemId)
          .eq('kind', kind);
        if (error) throw error;
      }
    },

    async syncFavoritesFromLocal(localFavs) {
      if (!currentUser || !Array.isArray(localFavs) || !localFavs.length) return;
      const rows = localFavs.map((f) => ({
        user_id: currentUser.id,
        item_id: f.id,
        kind: f.kind
      }));
      const { error } = await client.from('favorites').upsert(rows, {
        onConflict: 'user_id,item_id,kind',
        ignoreDuplicates: true
      });
      if (error) throw error;
    },

    async saveReservation(payload) {
      if (!currentUser) throw new Error('Sign in to reserve tickets.');
      const row = {
        user_id: currentUser.id,
        full_name: payload.fullName,
        email: payload.email,
        ticket_type: payload.ticketType,
        visit_date: payload.visitDate,
        visit_time: payload.visitTime,
        visitors: payload.visitors,
        total_cents: payload.totalCents
      };
      const { data, error } = await client.from('reservations').insert(row).select('id').single();
      if (error) throw error;
      return data;
    },

    async fetchReservations() {
      if (!currentUser) return [];
      const { data, error } = await client
        .from('reservations')
        .select('id, ticket_type, visit_date, visit_time, visitors, total_cents, created_at')
        .eq('user_id', currentUser.id)
        .order('visit_date', { ascending: true });
      if (error) throw error;
      return data || [];
    },

    async saveVisitRating(rating) {
      const row = {
        user_id: currentUser ? currentUser.id : null,
        rating: Number(rating)
      };
      const { error } = await client.from('visit_ratings').insert(row);
      if (error) throw error;
    }
  };

  global.MuseumDB = MuseumDB;
})(window);
