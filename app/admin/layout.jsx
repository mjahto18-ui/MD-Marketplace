export const metadata = {
  manifest: "/manifest-admin.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MD Admin",
  },
}

export default function AdminLayout({ children }) {
  return children
}
