export const metadata = {
  title: "قصة مجموعة MD-Group - عندما تفهم التجارة الإنسان",
  description: "لماذا بنينا MD-Group؟ منظومة واحدة تجمع السوق المحلي واطلب أي شيء والتاكسي والشحن والإعلان المجاني والبصمة، وقريباً الشحن من تركيا والصين والبلاد العربية، بتوصيل آمن وحماية حق وطلب بكلمة على الموقع أو واتساب.",
  openGraph: {
    title: "قصة مجموعة MD-Group",
    description: "كيف بنينا منظومة تفهم الإنسان بدل ما تجبره يتعلم النظام: سوق وتاكسي وشحن وإعلان وبصمة في نادٍ خاص مغلق",
    url: "https://www.md-marketplace.store/our-story",
    siteName: "MD-Marketplace",
    images: [{ url: "/icon.png", width: 512, height: 512 }],
    locale: "ar_LB",
    type: "article",
  },
  alternates: { canonical: "https://www.md-marketplace.store/our-story" },
  robots: { index: true, follow: true },
};

export default function OurStoryLayout({ children }) {
  return children;
}
