/**
 * Andrew G. Palaran — Portfolio Default Configuration
 * Baseline data for profile details, live projects, and 11 verified credentials.
 */

window.PortfolioApp = window.PortfolioApp || {};
window.PortfolioApp.config = window.PortfolioApp.config || {};

window.PortfolioApp.config.STORAGE_KEY = 'andrew-editorial-portfolio-v17';

window.PortfolioApp.config.defaultData = {
  name: 'Andrew G. Palaran',
  role: 'Project Manager & Full-Stack Developer',
  intro: 'Fourth-year BS Information Technology student at Southern Leyte State University (Class of 2027). Project Manager for WaterWatch, a web-based GIS water monitoring and forecasting project, with hands-on experience in web development, e-commerce, franchising, and inventory management.',
  about: 'Fourth-year BS Information Technology student at Southern Leyte State University, expecting to graduate in 2027. Project manager for WaterWatch, a web-based GIS water monitoring and forecasting project. Experience in web development, e-commerce, franchising, and inventory management, with an interest in practical business software.',
  email: 'andrewgpalaran@gmail.com',
  phone: '+63 905 736 1525',
  facebook: 'https://www.facebook.com/andrew.palaran.5',
  github: 'https://github.com/Sleepy-Builder',
  linkedin: 'https://www.linkedin.com/in/andrew-palaran-30b18844a',
  // kind: small label. what / part: the short explanation shown on each card.
  projects: [
    {
      title: 'WaterWatch',
      subtitle: 'Water quality monitoring for Maasin City',
      kind: 'Live system · Project Manager',
      tone: 'is-live',
      badge: 'GIS WEB PLATFORM',
      image: 'assets/project-waterwatch.jpg',
      what: 'A web system that maps water sources and household risks, so residents and health staff can see which water is safe.',
      part: 'Project Manager. I planned the work and led the team that delivered it.',
      tag: 'GIS mapping · Monitoring · Forecasting',
      url: 'https://waterwatch.tortor.org',
      actionText: 'Open live site ↗'
    },
    {
      title: 'SukiPay',
      subtitle: 'Credit tracker for small stores',
      kind: 'Live web app · Personal project',
      tone: 'is-live',
      badge: 'FULL-STACK WEB APP',
      image: 'assets/project-sukipay.jpg',
      what: 'A web app where store owners record customer credit (utang) and payments, and see who still owes them.',
      part: 'Full-stack developer. I built the pages, login and database with help from AI tools. The names shown are samples.',
      tag: 'Next.js · React · TypeScript · Supabase',
      url: 'https://sukipay.vercel.app',
      code: 'https://github.com/Sleepy-Builder/sukipay',
      actionText: 'Open live app ↗'
    },
    {
      title: 'Apex Horizon Motors',
      subtitle: 'Car dealership website',
      kind: 'Example school project · Web design',
      badge: 'SAMPLE WEBSITE',
      image: 'assets/project-cardealership.jpg',
      what: 'A made-up car dealership. Visitors can browse cars, compare them, and estimate a monthly payment.',
      part: 'I designed and built the pages. The company, cars and prices are samples.',
      tag: 'Vue 3 · Tailwind CSS · Responsive design',
      url: 'https://sleepy-builder.github.io/car_dealership/',
      code: 'https://github.com/Sleepy-Builder/car_dealership',
      actionText: 'Open sample site ↗'
    },
    {
      title: 'EaseStay',
      subtitle: 'Hotel and resort website',
      kind: 'Web design project',
      badge: 'SAMPLE WEBSITE',
      image: 'assets/project-easestay.jpg',
      what: 'A sample hotel site with a room list, photo gallery, dining page and a booking form.',
      part: 'I designed and built the pages. The hotel and its rates are samples.',
      tag: 'TypeScript · CSS · Responsive design',
      url: 'https://sleepy-builder.github.io/hotel/',
      code: 'https://github.com/Sleepy-Builder/hotel',
      actionText: 'Open sample site ↗'
    },
    {
      title: 'Uncle Brew',
      subtitle: 'Coffee shop website',
      kind: 'Example school project · Web design',
      badge: 'SAMPLE WEBSITE',
      image: 'assets/project-unclebrew.jpg',
      what: 'A coffee shop design with a drinks menu, a branch list, a franchise page and a drink builder.',
      part: 'I designed and built the pages for practice. This is not an official brand website.',
      tag: 'JavaScript · Tailwind CSS · Supabase',
      url: 'https://sleepy-builder.github.io/unclebrew-website/',
      code: 'https://github.com/Sleepy-Builder/unclebrew-website',
      actionText: 'Open sample site ↗'
    },
    {
      title: "Big Daddy's Cup",
      subtitle: 'Burger and silog restaurant website',
      kind: 'Example school project · Web design',
      badge: 'SAMPLE WEBSITE',
      image: 'assets/project-bigdaddycup.jpg',
      what: 'A restaurant design where visitors search the menu, find a branch and try a sample order with tracking.',
      part: 'I designed and built the pages for practice. Orders are simulated, and this is not an official brand website.',
      tag: 'JavaScript · Tailwind CSS · Responsive design',
      url: 'https://sleepy-builder.github.io/bigdaddycup_website/',
      code: 'https://github.com/Sleepy-Builder/bigdaddycup_website',
      actionText: 'Open sample site ↗'
    },
    {
      title: 'Online selling and franchising',
      subtitle: 'Business experience',
      kind: 'Work experience',
      tone: 'is-work',
      badge: 'BUSINESS OPERATIONS',
      image: '',
      what: 'Selling digital products online, and working with a franchise and its inventory.',
      part: 'This helps me understand what small businesses need from their software.',
      tag: 'E-commerce · Franchising · Inventory',
      url: '#contact',
      actionText: 'Contact me ↗'
    }
  ],
  certificates: [
    {
      title: 'Google AI Essentials (5-Course Specialization)',
      issuer: 'Google · Coursera',
      date: 'Apr 8, 2026',
      category: 'ai',
      image: 'assets/cert-google-ai.png',
      pdf: 'assets/cert-google-ai.pdf',
      verifyUrl: 'https://coursera.org/verify/specialization/VJZ30B6IIG8K'
    },
    {
      title: 'Introduction to Web Development with HTML, CSS, JavaScript',
      issuer: 'IBM · Coursera',
      date: 'Apr 1, 2026',
      category: 'technical',
      image: 'assets/cert-ibm-web.png',
      pdf: 'assets/cert-ibm-web.pdf',
      verifyUrl: 'https://coursera.org/verify/TPWZOE7G3R73'
    },
    {
      title: 'The Arduino Platform and C Programming',
      issuer: 'University of California, Irvine (UC Irvine) · Coursera',
      date: 'Mar 16, 2026',
      category: 'technical',
      image: 'assets/cert-uci-arduino.png',
      pdf: 'assets/cert-uci-arduino.pdf',
      verifyUrl: 'https://coursera.org/verify/P289W2Y88QT8'
    },
    {
      title: 'Introduction to AI',
      issuer: 'Google · Coursera',
      date: 'Apr 8, 2026',
      category: 'ai',
      image: 'assets/cert-google-intro-ai.png',
      pdf: 'assets/cert-google-intro-ai.pdf',
      verifyUrl: 'https://coursera.org/verify/HBN6K6VNFH3U'
    },
    {
      title: 'Maximize Productivity With AI Tools',
      issuer: 'Google · Coursera',
      date: 'Apr 8, 2026',
      category: 'ai',
      image: 'assets/cert-google-productivity.png',
      pdf: 'assets/cert-google-productivity.pdf',
      verifyUrl: 'https://coursera.org/verify/R26V8BUCZLY7'
    },
    {
      title: 'Discover the Art of Prompting',
      issuer: 'Google · Coursera',
      date: 'Apr 8, 2026',
      category: 'ai',
      image: 'assets/cert-google-prompting.png',
      pdf: 'assets/cert-google-prompting.pdf',
      verifyUrl: 'https://coursera.org/verify/Q4U8GQ1F6TQ7'
    },
    {
      title: 'Use AI Responsibly',
      issuer: 'Google · Coursera',
      date: 'Apr 8, 2026',
      category: 'ai',
      image: 'assets/cert-google-responsible-ai.png',
      pdf: 'assets/cert-google-responsible-ai.pdf',
      verifyUrl: 'https://coursera.org/verify/8Q7DVDR4A1XM'
    },
    {
      title: 'Stay Ahead of the AI Curve',
      issuer: 'Google · Coursera',
      date: 'Apr 8, 2026',
      category: 'ai',
      image: 'assets/cert-google-ai-curve.png',
      pdf: 'assets/cert-google-ai-curve.pdf',
      verifyUrl: 'https://coursera.org/verify/CH19GKWDIUXO'
    },
    {
      title: 'Data Analytics Foundations: Turn Data into Insights',
      issuer: 'IBM · Coursera',
      date: 'Apr 8, 2026',
      category: 'technical',
      image: 'assets/cert-ibm-data-analytics.png',
      pdf: 'assets/cert-ibm-data-analytics.pdf',
      verifyUrl: 'https://coursera.org/verify/QUM433ZCUD9Y'
    },
    {
      title: 'Introduction to IT Security',
      issuer: 'Akamai Technologies, Inc. · Coursera',
      date: 'Apr 23, 2026',
      category: 'technical',
      image: 'assets/cert-akamai-security.png',
      pdf: 'assets/cert-akamai-security.pdf',
      verifyUrl: 'https://coursera.org/verify/VYZLK7HEK2FH'
    },
    {
      title: 'Guided Website Development Project',
      issuer: 'University of Washington · Coursera',
      date: 'May 7, 2026',
      category: 'technical',
      image: 'assets/cert-uw-web-project.png',
      pdf: 'assets/cert-uw-web-project.pdf',
      verifyUrl: 'https://coursera.org/verify/C53M79XNXGFQ'
    }
  ]
};
