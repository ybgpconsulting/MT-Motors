import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * Two-language layer for the customer-facing site.
 *
 * English is the source language; every key also carries a plain, spoken
 * Hindi version written for a walk-in customer rather than a translator.
 * The admin dashboard stays in English on purpose.
 */

export type Lang = 'en' | 'hi';

const STORAGE_KEY = 'mtmotors.lang';

const DICT = {
  /* --- shell ------------------------------------------------------------ */
  'nav.home': { en: 'Home', hi: 'होम' },
  'nav.cars': { en: 'Buy car', hi: 'गाड़ी खरीदें' },
  'nav.sell': { en: 'Sell car', hi: 'गाड़ी बेचें' },
  'nav.services': { en: 'Service', hi: 'सर्विस' },
  'nav.contact': { en: 'Contact', hi: 'संपर्क' },
  'nav.sold': { en: 'Sold cars', hi: 'बिकी गाड़ियाँ' },
  'nav.openMenu': { en: 'Open menu', hi: 'मेन्यू खोलें' },
  'nav.closeMenu': { en: 'Close menu', hi: 'मेन्यू बंद करें' },
  'nav.skip': { en: 'Skip to content', hi: 'सीधे मुख्य जानकारी पर जाएँ' },
  'nav.quick': { en: 'Quick navigation', hi: 'मुख्य मेन्यू' },

  'lang.label': { en: 'Language', hi: 'भाषा' },

  'common.call': { en: 'Call now', hi: 'अभी कॉल करें' },
  'common.callShort': { en: 'Call', hi: 'कॉल' },
  'common.whatsapp': { en: 'WhatsApp', hi: 'व्हाट्सएप' },
  'common.whatsappUs': { en: 'Chat on WhatsApp', hi: 'व्हाट्सएप पर बात करें' },
  'common.viewAll': { en: 'View all', hi: 'सभी देखें' },
  'common.address': { en: 'Address', hi: 'पता' },
  'common.phone': { en: 'Phone', hi: 'फ़ोन' },
  'common.hours': { en: 'Open', hi: 'खुलने का समय' },
  'common.retry': { en: 'Try again', hi: 'फिर से कोशिश करें' },
  'common.siteDataError': {
    en: 'Some site information could not be loaded.',
    hi: 'साइट की कुछ जानकारी लोड नहीं हो सकी।',
  },
  'common.directions': { en: 'Get directions', hi: 'रास्ता देखें' },
  'common.close': { en: 'Close', hi: 'बंद करें' },
  'common.photos': { en: 'Photos', hi: 'फोटो' },
  'common.waAria': { en: 'Message MT Motors on WhatsApp', hi: 'MT Motors को व्हाट्सएप पर मैसेज करें' },
  'common.callAria': { en: 'Call MT Motors', hi: 'MT Motors पर कॉल करें' },
  'common.askOnWhatsapp': { en: 'Ask on WhatsApp', hi: 'व्हाट्सएप पर पूछें' },

  /* --- home ------------------------------------------------------------- */
  'home.eyebrow': { en: 'Pre-owned cars in Baghpat', hi: 'बागपत में पुरानी गाड़ियाँ' },
  'home.galleryLabel': { en: 'Featured car photos', hi: 'चुनिंदा कारों की तस्वीरें' },
  'home.galleryControls': { en: 'Car photo controls', hi: 'कार तस्वीर नियंत्रण' },
  'home.galleryPrevious': { en: 'Previous photo', hi: 'पिछली तस्वीर' },
  'home.galleryNext': { en: 'Next photo', hi: 'अगली तस्वीर' },
  'home.galleryPause': { en: 'Pause slideshow', hi: 'स्लाइडशो रोकें' },
  'home.galleryPlay': { en: 'Play slideshow', hi: 'स्लाइडशो चलाएँ' },
  'home.gallerySlide': { en: 'Photo {current} of {total}', hi: '{total} में से तस्वीर {current}' },
  'home.headline': { en: 'Find your next car.', hi: 'अपनी अगली गाड़ी चुनें।' },
  'home.highlight': { en: 'With confidence.', hi: 'पूरे भरोसे के साथ।' },
  'home.sub': {
    en: 'Browse cars available at MT Motors, compare the key details, and speak directly with our team.',
    hi: 'MT Motors पर उपलब्ध गाड़ियाँ देखें, ज़रूरी जानकारी की तुलना करें और हमारी टीम से सीधे बात करें।',
  },
  'home.searchPlaceholder': { en: 'Search brand or model — Swift, City, Creta…', hi: 'ब्रांड या मॉडल खोजें — Swift, City, Creta…' },
  'home.searchButton': { en: 'Search cars', hi: 'गाड़ियाँ खोजें' },
  'home.availableCars': { en: 'cars available', hi: 'गाड़ियाँ उपलब्ध' },
  'home.quickTitle': { en: 'What would you like to do?', hi: 'आप क्या करना चाहते हैं?' },
  'home.buyCta': { en: 'Buy a car', hi: 'गाड़ी खरीदें' },
  'home.buySub': { en: 'Cars in stock with price', hi: 'कीमत के साथ उपलब्ध गाड़ियाँ' },
  'home.sellCta': { en: 'Sell your car', hi: 'गाड़ी बेचें' },
  'home.sellSub': { en: 'Send details on WhatsApp', hi: 'व्हाट्सएप पर जानकारी भेजें' },
  'home.serviceCta': { en: 'Service & repair', hi: 'सर्विस और मरम्मत' },
  'home.serviceSub': { en: 'Servicing, repair, breakdown help', hi: 'सर्विस, मरम्मत, ब्रेकडाउन मदद' },
  'home.askBar': { en: 'Looking for a specific car? Ask us on WhatsApp', hi: 'कोई खास गाड़ी ढूँढ रहे हैं? व्हाट्सएप पर पूछें' },
  'home.featuredEyebrow': { en: 'Available now', hi: 'अभी उपलब्ध' },
  'home.featuredTitle': { en: 'Cars in stock', hi: 'उपलब्ध गाड़ियाँ' },
  'home.featuredText': {
    en: 'Compare price, year, fuel type and kilometres at a glance.',
    hi: 'कीमत, साल, ईंधन और चली दूरी की एक नज़र में तुलना करें।',
  },
  'home.viewAllCars': { en: 'View all cars', hi: 'सभी गाड़ियाँ देखें' },
  'home.emptyFeatured': { en: 'Cars are being updated', hi: 'गाड़ियाँ अपडेट हो रही हैं' },
  'home.emptyStock': { en: 'New stock is coming', hi: 'नई गाड़ियाँ आ रही हैं' },
  'home.emptyText': {
    en: 'New cars arrive regularly. Message us on WhatsApp and we will tell you what is on the forecourt right now.',
    hi: 'नई गाड़ियाँ आती रहती हैं। व्हाट्सएप पर मैसेज करें, हम बताएँगे अभी कौन सी गाड़ियाँ खड़ी हैं।',
  },
  'home.browseAll': { en: 'Browse all cars', hi: 'सभी गाड़ियाँ देखें' },
  'home.askAvailable': { en: "Ask what's available", hi: 'क्या उपलब्ध है, पूछें' },
  'home.whyEyebrow': { en: 'Why MT Motors', hi: 'MT Motors क्यों' },
  'home.whyTitle': { en: 'A local shop you can call directly.', hi: 'स्थानीय दुकान, सीधा संपर्क।' },
  'home.v1t': { en: 'Buy and sell in one place', hi: 'खरीदना और बेचना, एक ही जगह' },
  'home.v1x': {
    en: 'Pre-owned cars for sale, and straight help if you want to sell or exchange the car you already own.',
    hi: 'बिक्री के लिए पुरानी गाड़ियाँ, और अपनी गाड़ी बेचने या बदलने में सीधी मदद।',
  },
  'home.v2t': { en: 'Workshop in the same yard', hi: 'उसी जगह वर्कशॉप' },
  'home.v2x': {
    en: 'Servicing, repairs and maintenance handled next to the forecourt, so the car you buy is looked after too.',
    hi: 'सर्विस, मरम्मत और मेंटेनेंस उसी जगह, ताकि खरीदी गाड़ी की देखभाल भी हो जाए।',
  },
  'home.v3t': { en: 'No call centre', hi: 'कोई कॉल सेंटर नहीं' },
  'home.v3x': {
    en: 'You call or message the shop directly and speak to the people who work on the cars.',
    hi: 'आप सीधे दुकान पर कॉल या मैसेज करें और उन्हीं लोगों से बात करें जो गाड़ियों पर काम करते हैं।',
  },
  'home.v4t': { en: 'On Meerut Road, Tatiri', hi: 'मेरठ रोड, ततिरी' },
  'home.v4x': {
    en: 'Opposite Sarvodaya Hospital — easy to reach from Tatiri, Baghpat and nearby villages.',
    hi: 'सर्वोदय हॉस्पिटल के सामने — ततिरी, बागपत और आसपास के गाँवों से आसान पहुँच।',
  },
  'home.v5t': { en: 'Clear answers first', hi: 'पहले साफ़ जवाब' },
  'home.v5x': {
    en: 'You hear the real condition, the work needed and the next step before you decide anything.',
    hi: 'कोई फ़ैसला लेने से पहले गाड़ी की असली हालत, ज़रूरी काम और अगला कदम साफ़ बताया जाता है।',
  },
  'home.v6t': { en: 'Listed open 24 hours', hi: '24 घंटे खुला' },
  'home.v6x': {
    en: 'The shop is listed as open 24 hours on Google. For a particular car, a quick call ahead is best.',
    hi: 'गूगल पर दुकान 24 घंटे खुली है। किसी खास गाड़ी के लिए पहले कॉल कर लें।',
  },
  'home.sellEyebrow': { en: 'Sell or exchange', hi: 'बेचें या बदलें' },
  'home.sellHeading': { en: 'Thinking of selling your car?', hi: 'अपनी गाड़ी बेचना चाहते हैं?' },
  'home.sellBody': {
    en: 'Connect with MT Motors to discuss your vehicle and explore your selling options.',
    hi: 'MT Motors से बात करें और अपनी गाड़ी के लिए सही विकल्प जानें।',
  },
  'home.sellOnWhatsapp': { en: 'Sell on WhatsApp', hi: 'व्हाट्सएप पर गाड़ी बेचें' },
  'home.howItWorks': { en: 'How it works', hi: 'कैसे होता है' },
  'home.serviceEyebrow': { en: 'Service & repair', hi: 'सर्विस और मरम्मत' },
  'home.serviceHeading': {
    en: 'Service, repair and breakdown assistance.',
    hi: 'सर्विस, मरम्मत और ब्रेकडाउन मदद।',
  },
  'home.serviceBody': {
    en: 'Keep your car running the way it should with practical, hands-on mechanical support from MT Motors.',
    hi: 'MT Motors की वर्कशॉप में भरोसेमंद मैकेनिक से अपनी गाड़ी दुरुस्त रखें।',
  },
  'home.allServices': { en: 'All services', hi: 'सभी सर्विस' },
  'home.reviewsEyebrow': { en: 'Google reviews', hi: 'गूगल रिव्यू' },
  'home.reviewsTitle': { en: '{count} Google reviews', hi: 'गूगल पर {count} रिव्यू' },
  'home.reviewsFallback': { en: 'Reviews on Google', hi: 'गूगल पर रिव्यू' },
  'home.reviewsText': {
    en: "Recent reviews are shown directly from Google Maps. We don't write or edit them.",
    hi: 'हाल के रिव्यू सीधे Google Maps से दिखाए जाते हैं। हम इन्हें लिखते या बदलते नहीं हैं।',
  },
  'home.reviewsSnapshotText': {
    en: 'Google Maps snapshot checked {date}. Highlights are summaries, not direct quotes; live data will replace them automatically once API access is connected.',
    hi: 'Google Maps स्नैपशॉट {date} को देखा गया। हाइलाइट असली रिव्यू का सार हैं, सीधे उद्धरण नहीं; API जुड़ने पर लाइव डेटा अपने-आप दिखेगा।',
  },
  'home.reviewsLoading': {
    en: 'Read the latest reviews on Google Maps while we connect live reviews here.',
    hi: 'यहाँ लाइव रिव्यू जुड़ने तक Google Maps पर ताज़ा रिव्यू पढ़ें।',
  },
  'home.reviewsError': {
    en: 'Live Google reviews are unavailable. Showing the Google Maps snapshot checked {date}.',
    hi: 'लाइव Google रिव्यू उपलब्ध नहीं हैं। {date} को देखा गया Google Maps स्नैपशॉट दिखाया जा रहा है।',
  },
  'home.reviewsEmpty': {
    en: 'No review details are displayed here yet. Read the latest reviews on Google Maps.',
    hi: 'रिव्यू की जानकारी अभी यहाँ नहीं दिख रही। ताज़ा रिव्यू Google Maps पर पढ़ें।',
  },
  'home.viewReviews': { en: 'Read reviews on Google Maps', hi: 'Google Maps पर रिव्यू पढ़ें' },
  'home.findEyebrow': { en: 'Find us', hi: 'हमें ढूंढें' },
  'home.findTitle': {
    en: 'Meerut Road, Tatiri — opposite Sarvodaya Hospital.',
    hi: 'मेरठ रोड, ततिरी — सर्वोदय हॉस्पिटल के सामने।',
  },

  /* --- cars ------------------------------------------------------------- */
  'cars.h1': { en: 'Used cars for sale in Baghpat', hi: 'बागपत में बिक्री के लिए पुरानी गाड़ियाँ' },
  'cars.lede': {
    en: 'Browse quality used cars in Baghpat.',
    hi: 'बागपत में अच्छी पुरानी गाड़ियाँ देखें।',
  },
  'cars.inventoryOne': { en: 'car in our inventory', hi: 'गाड़ी हमारी सूची में' },
  'cars.inventoryMany': { en: 'cars in our inventory', hi: 'गाड़ियाँ हमारी सूची में' },
  'cars.results': { en: 'Browse the cars', hi: 'गाड़ियाँ देखें' },
  'cars.search': { en: 'Search brand or model', hi: 'ब्रांड या मॉडल खोजें' },
  'cars.quick': { en: 'Quick picks', hi: 'जल्दी चुनें' },
  'cars.chipAll': { en: 'All', hi: 'सभी' },
  'cars.chipUnder3': { en: 'Under ₹3 lakh', hi: '₹3 लाख तक' },
  'cars.chip3to5': { en: '₹3–5 lakh', hi: '₹3–5 लाख' },
  'cars.chip5to8': { en: '₹5–8 lakh', hi: '₹5–8 लाख' },
  'cars.chip8plus': { en: '₹8 lakh+', hi: '₹8 लाख+' },
  'cars.chipPetrol': { en: 'Petrol', hi: 'पेट्रोल' },
  'cars.chipDiesel': { en: 'Diesel', hi: 'डीज़ल' },
  'cars.chipAutomatic': { en: 'Automatic', hi: 'ऑटोमैटिक' },
  'cars.filters': { en: 'Filters', hi: 'फ़िल्टर' },
  'cars.hideFilters': { en: 'Hide filters', hi: 'फ़िल्टर छिपाएँ' },
  'cars.filterHint': {
    en: 'Narrow the list by brand, year, fuel, and more.',
    hi: 'ब्रांड, साल, ईंधन और अन्य विकल्पों से सूची छाँटें।',
  },
  'cars.activeFilters': { en: 'Active filters', hi: 'चुने हुए फ़िल्टर' },
  'cars.show': { en: 'Show', hi: 'दिखाएँ' },
  'cars.hide': { en: 'Hide', hi: 'छिपाएँ' },
  'cars.brand': { en: 'Brand', hi: 'ब्रांड' },
  'cars.allBrands': { en: 'All brands', hi: 'सभी ब्रांड' },
  'cars.model': { en: 'Model', hi: 'मॉडल' },
  'cars.allModels': { en: 'All models', hi: 'सभी मॉडल' },
  'cars.budget': { en: 'Budget (₹)', hi: 'बजट (₹)' },
  'cars.min': { en: 'Min', hi: 'कम से कम' },
  'cars.max': { en: 'Max', hi: 'ज़्यादा से' },
  'cars.year': { en: 'Year', hi: 'साल' },
  'cars.from': { en: 'From', hi: 'से' },
  'cars.to': { en: 'To', hi: 'तक' },
  'cars.fuel': { en: 'Fuel', hi: 'ईंधन' },
  'cars.anyFuel': { en: 'Any fuel', hi: 'कोई भी ईंधन' },
  'cars.transmission': { en: 'Transmission', hi: 'गियर' },
  'cars.anyTransmission': { en: 'Any', hi: 'कोई भी' },
  'cars.body': { en: 'Body type', hi: 'गाड़ी का प्रकार' },
  'cars.anyBody': { en: 'Any', hi: 'कोई भी' },
  'cars.km': { en: 'Kilometres driven', hi: 'चली दूरी' },
  'cars.anyKm': { en: 'Any reading', hi: 'कोई भी' },
  'cars.km20': { en: 'Under 20,000 km', hi: '20,000 किमी से कम' },
  'cars.km40': { en: 'Under 40,000 km', hi: '40,000 किमी से कम' },
  'cars.km60': { en: 'Under 60,000 km', hi: '60,000 किमी से कम' },
  'cars.km80': { en: 'Under 80,000 km', hi: '80,000 किमी से कम' },
  'cars.km100': { en: 'Under 1,00,000 km', hi: '1,00,000 किमी से कम' },
  'cars.availability': { en: 'Availability', hi: 'उपलब्धता' },
  'cars.allAvailable': { en: 'All cars', hi: 'सभी गाड़ियाँ' },
  'cars.available': { en: 'Available', hi: 'उपलब्ध' },
  'cars.reserved': { en: 'Reserved', hi: 'बुक' },
  'cars.reset': { en: 'Reset filters', hi: 'फ़िल्टर हटाएँ' },
  'cars.sort': { en: 'Sort', hi: 'क्रम' },
  'cars.sortNewest': { en: 'Newest first', hi: 'नई पहले' },
  'cars.sortPriceAsc': { en: 'Price: low to high', hi: 'कीमत: कम से ज़्यादा' },
  'cars.sortPriceDesc': { en: 'Price: high to low', hi: 'कीमत: ज़्यादा से कम' },
  'cars.sortYear': { en: 'Year: newest', hi: 'साल: नई पहले' },
  'cars.sortKm': { en: 'Km: low to high', hi: 'दूरी: कम से ज़्यादा' },
  'cars.countOne': { en: '{count} car', hi: '{count} गाड़ी' },
  'cars.countMany': { en: '{count} cars', hi: '{count} गाड़ियाँ' },
  'cars.loading': { en: 'Loading…', hi: 'लोड हो रहा है…' },
  'cars.loadError': {
    en: 'Cars could not load right now. Please call {phone} or message us on WhatsApp.',
    hi: 'गाड़ियाँ अभी लोड नहीं हो पाईं। कृपया {phone} पर कॉल करें या व्हाट्सएप पर मैसेज करें।',
  },
  'cars.retry': { en: 'Try loading cars again', hi: 'गाड़ियाँ फिर से लोड करें' },
  'cars.noMatch': { en: 'No cars match this', hi: 'इस चुनाव से कोई गाड़ी नहीं मिली' },
  'cars.noMatchText': {
    en: 'Try a higher budget or remove one filter. Message us and we will look for a car that fits.',
    hi: 'बजट बढ़ाएँ या कोई फ़िल्टर हटाएँ। मैसेज करें, हम आपके हिसाब की गाड़ी ढूंढेंगे।',
  },
  'cars.showAll': { en: 'Show all cars', hi: 'सभी गाड़ियाँ दिखाएँ' },
  'cars.emptyTitle': { en: 'Stock is being updated', hi: 'गाड़ियाँ अपडेट हो रही हैं' },
  'cars.emptyText': {
    en: 'We only list cars that are really standing here. Message us and we will tell you what is coming in.',
    hi: 'हम सिर्फ़ वही गाड़ियाँ दिखाते हैं जो सच में खड़ी हैं। मैसेज करें, हम बताएँगे क्या आ रहा है।',
  },
  'cars.sellInstead': { en: 'Sell your car instead', hi: 'अपनी गाड़ी बेचें' },
  'cars.anyBudget': { en: 'Any budget', hi: 'कोई भी बजट' },
  'cars.anyYear': { en: 'Any year', hi: 'कोई भी साल' },

  /* --- status / cards --------------------------------------------------- */
  'status.available': { en: 'Available', hi: 'उपलब्ध' },
  'status.reserved': { en: 'Reserved', hi: 'बुक' },
  'status.sold': { en: 'Sold', hi: 'बिक गई' },
  'status.inactive': { en: 'Not listed', hi: 'सूची में नहीं' },
  'card.featured': { en: 'Featured', hi: 'चुनिंदा' },
  'card.negotiable': { en: 'Negotiable', hi: 'मोल-भाव' },
  'card.view': { en: 'View', hi: 'देखें' },
  'card.photosSoon': { en: 'Photos coming soon', hi: 'फोटो जल्द आएँगी' },
  'card.enquireAria': { en: 'Ask about {name} on WhatsApp', hi: '{name} के बारे में व्हाट्सएप पर पूछें' },

  /* --- car detail ------------------------------------------------------- */
  'cd.missingTitle': { en: 'This car is no longer listed', hi: 'यह गाड़ी अब सूची में नहीं है' },
  'cd.loadError': {
    en: 'This car could not be loaded. Please try again.',
    hi: 'यह गाड़ी लोड नहीं हो सकी। कृपया फिर से कोशिश करें।',
  },
  'cd.missingText': {
    en: 'It may have been sold. Message us on WhatsApp and we will tell you what is available now.',
    hi: 'यह बिक चुकी हो सकती है। व्हाट्सएप पर मैसेज करें, हम बताएँगे अभी क्या उपलब्ध है।',
  },
  'cd.browse': { en: 'See available cars', hi: 'उपलब्ध गाड़ियाँ देखें' },
  'cd.priceOnRequest': { en: 'Ask the price on WhatsApp', hi: 'व्हाट्सएप पर कीमत पूछें' },
  'cd.negotiable': { en: 'Price can be discussed', hi: 'कीमत पर बात हो सकती है' },
  'cd.asking': { en: 'Asking price', hi: 'मांगी गई कीमत' },
  'cd.soldNote': {
    en: 'This car has been sold. Ask us about similar cars available now.',
    hi: 'यह गाड़ी बिक चुकी है। मिलती-जुलती उपलब्ध गाड़ियों के बारे में पूछें।',
  },
  'cd.reservedNote': {
    en: 'This car is reserved right now. Message us to check if it opens up again.',
    hi: 'यह गाड़ी अभी बुक है। मैसेज करें और पूछें कि दोबारा उपलब्ध होगी या नहीं।',
  },
  'cd.overview': { en: 'Car details', hi: 'गाड़ी की जानकारी' },
  'cd.description': { en: 'Description', hi: 'जानकारी' },
  'cd.features': { en: 'Features', hi: 'फ़ीचर' },
  'cd.interested': { en: 'Interested in this car?', hi: 'यह गाड़ी पसंद आई?' },
  'cd.interestedText': {
    en: 'Message us on WhatsApp or call {phone}. Say “{name}” and we will share the latest price and availability.',
    hi: 'व्हाट्सएप पर मैसेज करें या {phone} पर कॉल करें। “{name}” बोलें, हम ताज़ा कीमत और उपलब्धता बताएँगे।',
  },
  'cd.otherCars': { en: 'See other cars', hi: 'दूसरी गाड़ियाँ देखें' },
  'cd.gallery': { en: 'Open photos', hi: 'फोटो देखें' },
  'cd.noPhotos': { en: 'No photos available', hi: 'फोटो उपलब्ध नहीं' },
  'cd.regYear': { en: 'Registration year', hi: 'रजिस्ट्रेशन साल' },
  'cd.manufactured': { en: 'Made in', hi: 'बनने का साल' },
  'cd.fuel': { en: 'Fuel', hi: 'ईंधन' },
  'cd.transmission': { en: 'Transmission', hi: 'गियर' },
  'cd.km': { en: 'Kilometres driven', hi: 'चली दूरी' },
  'cd.ownership': { en: 'Owner', hi: 'मालिक' },
  'cd.body': { en: 'Type', hi: 'प्रकार' },
  'cd.color': { en: 'Colour', hi: 'रंग' },
  'cd.state': { en: 'Registered in', hi: 'रजिस्ट्रेशन राज्य' },
  'cd.engine': { en: 'Engine', hi: 'इंजन' },
  'cd.condition': { en: 'Condition', hi: 'हालत' },
  'cd.location': { en: 'Location', hi: 'जगह' },
  'cd.assurance1': {
    en: 'Details are exactly as published by MT Motors for this car.',
    hi: 'जानकारी बिल्कुल वैसी ही है जैसी MT Motors ने इस गाड़ी के लिए दी है।',
  },
  'cd.assurance2': {
    en: 'Enquiries are answered by the shop itself, not a call centre.',
    hi: 'जवाब दुकान से ही मिलता है, किसी कॉल सेंटर से नहीं।',
  },
  'cd.enquiry': { en: 'WhatsApp enquiry', hi: 'व्हाट्सएप पर पूछें' },

  /* --- sell ------------------------------------------------------------- */
  'sell.h1': { en: 'Sell your car in Baghpat', hi: 'बागपत में अपनी गाड़ी बेचें' },
  'sell.lede': {
    en: 'Fill 5 easy details and send them on WhatsApp. We will call you back and talk about the price.',
    hi: 'बस 5 आसान जानकारी भरें और व्हाट्सएप पर भेजें। हम आपको कॉल करके कीमत पर बात करेंगे।',
  },
  'sell.formTitle': { en: 'Your car details', hi: 'अपनी गाड़ी की जानकारी' },
  'sell.formHint': {
    en: 'Nothing is saved on this website. WhatsApp opens with your details already filled in.',
    hi: 'इस वेबसाइट पर कुछ भी सेव नहीं होता। व्हाट्सएप आपकी जानकारी भरकर खुलेगा।',
  },
  'sell.make': { en: 'Car company', hi: 'गाड़ी की कंपनी' },
  'sell.model': { en: 'Model', hi: 'मॉडल' },
  'sell.year': { en: 'Year', hi: 'साल' },
  'sell.fuel': { en: 'Fuel', hi: 'ईंधन' },
  'sell.km': { en: 'How much driven', hi: 'कितनी चली' },
  'sell.owner': { en: 'How many owners', hi: 'कितने मालिक' },
  'sell.pickMake': { en: 'Choose company', hi: 'कंपनी चुनें' },
  'sell.pickModel': { en: 'Choose model', hi: 'मॉडल चुनें' },
  'sell.pickYear': { en: 'Choose year', hi: 'साल चुनें' },
  'sell.pickFuel': { en: 'Choose fuel', hi: 'ईंधन चुनें' },
  'sell.pickKm': { en: 'Choose distance', hi: 'दूरी चुनें' },
  'sell.pickOwner': { en: 'Choose', hi: 'चुनें' },
  'sell.send': { en: 'Send details on WhatsApp', hi: 'व्हाट्सएप पर जानकारी भेजें' },
  'sell.sendHint': {
    en: 'The chat opens with everything filled in — just press send.',
    hi: 'चैट में सारी जानकारी भर जाएगी — बस भेजें दबाएँ।',
  },
  'sell.callInstead': { en: 'Or call {phone}', hi: 'या {phone} पर कॉल करें' },
  'sell.instant': { en: 'Just want to talk? Open WhatsApp', hi: 'सीधे बात करनी है? व्हाट्सएप खोलें' },
  'sell.stepsTitle': { en: 'How it works', hi: 'कैसे होता है' },
  'sell.step1t': { en: 'Send your car details', hi: 'गाड़ी की जानकारी भेजें' },
  'sell.step1x': {
    en: 'Company, model, year, fuel and how much it has run — all from the dropdowns above.',
    hi: 'कंपनी, मॉडल, साल, ईंधन और चली दूरी — सब ऊपर दिए ड्रॉपडाउन से चुनें।',
  },
  'sell.step2t': { en: 'We call you back', hi: 'हम कॉल करते हैं' },
  'sell.step2x': {
    en: 'We talk about the car, its condition, the papers and what price makes sense for both sides.',
    hi: 'गाड़ी, उसकी हालत, कागज़ों और दोनों के लिए ठीक कीमत पर बात होती है।',
  },
  'sell.step3t': { en: 'Decide at the shop', hi: 'दुकान पर फ़ैसला' },
  'sell.step3x': {
    en: 'Bring the car, we look at it, and if you are happy we complete the paperwork together.',
    hi: 'गाड़ी लाएँ, हम देखते हैं, और आप खुश हों तो कागज़ी काम साथ में पूरा करते हैं।',
  },
  'sell.readyTitle': { en: 'Keep these handy, if you have them', hi: 'ये चीज़ें पास रखें, अगर हों' },
  'sell.ready1': { en: 'Registration certificate (RC)', hi: 'रजिस्ट्रेशन कार्ड (RC)' },
  'sell.ready2': { en: 'Insurance papers', hi: 'बीमा के कागज़' },
  'sell.ready3': { en: 'Service records', hi: 'सर्विस के रिकॉर्ड' },
  'sell.ready4': { en: 'A few photos of the car', hi: 'गाड़ी की कुछ फोटो' },
  'sell.noValuation': {
    en: 'We do not quote prices online. The price is discussed after the car has been seen.',
    hi: 'हम ऑनलाइन कीमत नहीं बताते। गाड़ी देखने के बाद कीमत पर बात होती है।',
  },

  /* --- services --------------------------------------------------------- */
  'svc.h1': { en: 'Car service and repair in Tatiri, Baghpat', hi: 'ततिरी, बागपत में गाड़ी की सर्विस और मरम्मत' },
  'svc.lede': {
    en: 'Servicing, repairs, maintenance and breakdown help from the workshop on Meerut Road, opposite Sarvodaya Hospital.',
    hi: 'मेरठ रोड, सर्वोदय हॉस्पिटल के सामने वाली वर्कशॉप से सर्विस, मरम्मत, मेंटेनेंस और ब्रेकडाउन मदद।',
  },
  'svc.workshop': { en: 'Workshop', hi: 'वर्कशॉप' },
  'svc.breakdownEyebrow': { en: 'Breakdown help', hi: 'ब्रेकडाउन मदद' },
  'svc.breakdownTitle': { en: 'Car broken down?', hi: 'गाड़ी खराब हो गई?' },
  'svc.breakdownText': {
    en: 'If your car will not start or has stopped around Tatiri, Baghpat or Meerut Road, call MT Motors. Tell us where you are and what the car is doing.',
    hi: 'अगर गाड़ी स्टार्ट नहीं हो रही या ततिरी, बागपत या मेरठ रोड पर रुक गई है, तो MT Motors पर कॉल करें। बताएँ आप कहाँ हैं और गाड़ी क्या कर रही है।',
  },
  'svc.callHelp': { en: 'Call for help', hi: 'मदद के लिए कॉल करें' },
  'svc.waBreakdown': { en: 'WhatsApp: I need help', hi: 'व्हाट्सएप: मदद चाहिए' },
  'svc.open24': {
    en: 'Listed open 24 hours. Calling is the fastest way to reach us.',
    hi: '24 घंटे खुला। सबसे जल्दी संपर्क के लिए कॉल करें।',
  },
  'svc.emptyTitle': { en: 'Service details are being updated', hi: 'सर्विस की जानकारी अपडेट हो रही है' },
  'svc.emptyText': {
    en: 'Call the workshop and we will tell you what your car needs.',
    hi: 'वर्कशॉप पर कॉल करें, हम बताएँगे आपकी गाड़ी को क्या चाहिए।',
  },
  'svc.enquiry': { en: 'WhatsApp enquiry', hi: 'व्हाट्सएप पर पूछें' },

  /* --- contact ---------------------------------------------------------- */
  'ct.h1': { en: 'Talk to MT Motors', hi: 'MT Motors से बात करें' },
  'ct.lede': {
    en: 'Call, message on WhatsApp, or come to the shop on Meerut Road. No form, no account.',
    hi: 'कॉल करें, व्हाट्सएप पर मैसेज करें, या मेरठ रोड पर दुकान आएँ। कोई फ़ॉर्म नहीं, कोई अकाउंट नहीं।',
  },
  'ct.messageUs': { en: 'Message MT Motors', hi: 'MT Motors को मैसेज करें' },
  'ct.whatsappLabel': { en: 'WhatsApp', hi: 'व्हाट्सएप' },
  'ct.google': { en: 'Google profile', hi: 'गूगल प्रोफ़ाइल' },
  'ct.note': {
    en: 'The shop is listed as open 24 hours. For a particular car or repair, a quick call before you travel is best.',
    hi: 'दुकान 24 घंटे खुली है। किसी खास गाड़ी या मरम्मत के लिए निकलने से पहले कॉल कर लें।',
  },
  'ct.buyTitle': { en: 'Buying a car', hi: 'गाड़ी खरीदना' },
  'ct.buyText': {
    en: 'See the cars in stock, then message or call about the one you like.',
    hi: 'उपलब्ध गाड़ियाँ देखें, फिर जो पसंद आए उसके बारे में मैसेज या कॉल करें।',
  },
  'ct.buyLink': { en: 'View cars', hi: 'गाड़ियाँ देखें' },
  'ct.sellTitle': { en: 'Selling a car', hi: 'गाड़ी बेचना' },
  'ct.sellText': {
    en: 'Send your car details on WhatsApp and we will tell you your options.',
    hi: 'व्हाट्सएप पर अपनी गाड़ी की जानकारी भेजें, हम विकल्प बताएँगे।',
  },
  'ct.sellLink': { en: 'Sell your car', hi: 'गाड़ी बेचें' },
  'ct.serviceTitle': { en: 'Service or repair', hi: 'सर्विस या मरम्मत' },
  'ct.serviceText': {
    en: 'Servicing, repairs, maintenance and breakdown help from the same workshop.',
    hi: 'सर्विस, मरम्मत, मेंटेनेंस और ब्रेकडाउन मदद, उसी वर्कशॉप से।',
  },
  'ct.serviceLink': { en: 'See services', hi: 'सर्विस देखें' },

  /* --- sold ------------------------------------------------------------- */
  'sold.h1': { en: 'Cars that found a new home', hi: 'जो गाड़ियाँ नए घर पहुँचीं' },
  'sold.lede': {
    en: 'These cars have been sold through MT Motors and stay here as a record.',
    hi: 'ये गाड़ियाँ MT Motors से बिक चुकी हैं और रिकॉर्ड के लिए यहाँ रखी हैं।',
  },
  'sold.emptyTitle': { en: 'No sold cars shown right now', hi: 'अभी बिकी गाड़ियाँ नहीं दिखाई गई हैं' },
  'sold.loadError': {
    en: 'Sold cars could not be loaded. Please try again.',
    hi: 'बिकी गाड़ियाँ लोड नहीं हो सकीं। कृपया फिर से कोशिश करें।',
  },
  'sold.emptyText': {
    en: 'Sold cars appear here only when the shop chooses to show them.',
    hi: 'बिकी गाड़ियाँ यहाँ तभी दिखती हैं जब दुकान उन्हें दिखाना चाहे।',
  },
  'sold.askStock': { en: 'Ask about stock', hi: 'स्टॉक के बारे में पूछें' },

  /* --- 404 -------------------------------------------------------------- */
  'nf.title': { en: 'Page not found', hi: 'पेज नहीं मिला' },
  'nf.text': { en: 'This page does not exist. Let us take you back.', hi: 'यह पेज मौजूद नहीं है। चलिए वापस चलें।' },
  'nf.home': { en: 'Go to home', hi: 'होम पर जाएँ' },

  /* --- footer ----------------------------------------------------------- */
  'footer.blurb': {
    en: 'Used cars, car purchase and a full-service workshop in Tatiri, Baghpat.',
    hi: 'पुरानी गाड़ियाँ, गाड़ी खरीद और पूरी सर्विस वर्कशॉप — ततिरी, बागपत।',
  },
  'footer.explore': { en: 'Explore', hi: 'देखें' },
  'footer.about': { en: 'About MT Motors', hi: 'MT Motors के बारे में' },
  'footer.workshop': { en: 'Workshop', hi: 'वर्कशॉप' },
  'footer.visit': { en: 'Visit / Call', hi: 'पता / फ़ोन' },
  'footer.usedCars': { en: 'Used cars for sale', hi: 'बिक्री के लिए गाड़ियाँ' },
  'footer.soldCars': { en: 'Sold cars', hi: 'बिकी गाड़ियाँ' },
  'footer.sellYours': { en: 'Sell your car', hi: 'अपनी गाड़ी बेचें' },
  'footer.serviceRepair': { en: 'Service & repair', hi: 'सर्विस और मरम्मत' },
  'footer.contactDir': { en: 'Contact & directions', hi: 'संपर्क और रास्ता' },
  'footer.rights': { en: 'All rights reserved.', hi: 'सर्वाधिकार सुरक्षित।' },
  'footer.servicing': { en: 'Car servicing', hi: 'गाड़ी की सर्विस' },
  'footer.repairs': { en: 'General repairs', hi: 'सामान्य मरम्मत' },
  'footer.maintenance': { en: 'Maintenance', hi: 'मेंटेनेंस' },
  'footer.breakdown': { en: 'Breakdown help', hi: 'ब्रेकडाउन मदद' },
} as const;

export type TKey = keyof typeof DICT;

interface WaMessages {
  general: string;
  sell: string;
  sellVehicle: (details: string) => string;
  repair: (service?: string) => string;
  breakdown: string;
  carEnquiry: (name: string, url: string) => string;
}

const WA: WaMessages = {
  general: 'Namaste MT Motors, maine aapki website visit ki hai. Mujhe cars aur services ke baare mein jankari chahiye.',
  sell: 'Namaste MT Motors, maine aapki website visit ki hai. Main apni car sell karna chahta/chahti hoon. Please next steps batayein.',
  sellVehicle: (details) =>
    `Namaste MT Motors, maine aapki website visit ki hai. Main apni car sell karna chahta/chahti hoon.\n${details}\nNext steps ke liye please contact karein.`,
  repair: (service) =>
    service
      ? `Namaste MT Motors, maine aapki website visit ki hai. Mujhe ${service} ke liye service/repair help chahiye. Please guide karein.`
      : 'Namaste MT Motors, maine aapki website visit ki hai. Mujhe car servicing ya repair ke baare mein help chahiye. Please guide karein.',
  breakdown:
    'Namaste MT Motors, maine aapki website visit ki hai. Meri car breakdown ho gayi hai. Please mujhe call karein.',
  carEnquiry: (name, url) =>
    `Namaste MT Motors, maine aapki website visit ki hai. Mujhe ${name} mein interest hai. Please iska latest price aur details share karein.\nWebsite link: ${url}`,
};

interface LangState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  /** Use the shop's own (English) wording when English is selected. */
  pick: (en: string, hi: string) => string;
  wa: WaMessages;
}

function detectLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'hi') return stored;
  } catch {
    // Language detection still works when browser storage is disabled.
  }
  return navigator.language?.toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

const LangContext = createContext<LangState>({
  lang: 'en',
  setLang: () => undefined,
  t: (key) => DICT[key].en,
  pick: (en) => en,
  wa: WA,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang);

  useEffect(() => {
    document.documentElement.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* storage can be blocked — the switch still works for the session */
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);

  const t = useCallback(
    (key: TKey, vars?: Record<string, string | number>) => {
      const entry = DICT[key];
      const base: string = lang === 'hi' ? entry.hi : entry.en;
      if (!vars) return base;
      return base.replace(/\{(\w+)\}/g, (match, name: string) =>
        name in vars ? String(vars[name]) : match,
      );
    },
    [lang],
  );

  const value = useMemo<LangState>(
    () => ({ lang, setLang, t, pick: (en, hi) => (lang === 'hi' ? hi : en), wa: WA }),
    [lang, setLang, t],
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangState {
  return useContext(LangContext);
}
