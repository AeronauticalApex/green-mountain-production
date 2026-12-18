/* Green Mountain Production — site configuration.
   Edit the values here; every page reads from this one file. */
window.GMP_CONFIG = {
  biz: {
    name: 'Green Mountain Production',
    owner: 'Micah Bathrick',
    tagline: "Capturing life's moments through lenses",
    email: 'micahbathrick@gmail.com',
    phone: '+18027779972',
    phoneDisplay: '(802) 777-9972',
    city: 'Burlington, Vermont',
    county: 'Chittenden County',
    state: 'Vermont',
    instagram: 'greenmountainproduction'
  },

  /* Live back end (optional). Leave both blank to run in preview mode, where
     data is kept in this browser only. To go live, run supabase/schema.sql in
     a Supabase project and paste that project's URL and publishable (anon) key. */
  supabase: { url: '', anonKey: '' },

  services: [
    'Sports Photography',
    'Car Photography',
    'Wedding Portraits',
    'Portrait Session',
    'Film & Video Production',
    'Something else'
  ]
};
