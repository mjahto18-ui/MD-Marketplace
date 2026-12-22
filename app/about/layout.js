export const metadata = {
    title: "من نحن - MD-Marketplace | منصتك الرقمية الذكية في لبنان - MD-Group",
  description: "MD-Marketplace هي المنصة الرقمية ضمن MD-Group في لبنان. تسوق من المتاجر، طلب خاص، توصيلة خاصة MD-Taxi، وتنسيق طرود MD Express لأصحاب الصفحات والمتاجر مع تتبع برقم الشحنة وكشف حساب للتاجر. دفع نقدي أو عبر Wish وتتبع مباشر.",
  openGraph: {
    title: "من نحن - MD-Marketplace - MD-Group",
    description: "منصتك الرقمية الذكية في لبنان: تسوق، MD-Taxi، وMD Express لتنسيق الطرود وتتبعها",
    url: "https://www.md-marketplace.store/about",
    siteName: "MD-Marketplace",
    images: [{ url: "/icon.png", width: 512, height: 512, alt: "MD-Marketplace" }],
    locale: "ar_LB",
    type: "website",
  },
  alternates: { canonical: "https://www.md-marketplace.store/about" },
  robots: { index: true, follow: true },
};

export default function AboutLayout({ children }) {
  return children;
}
