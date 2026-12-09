import AdminProvider from "@/components/admin/AdminProvider";

// text-slate-900 only affects the login card; HostView sets its own white text.
export default function HostLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-900 text-slate-900">
      <AdminProvider>{children}</AdminProvider>
    </div>
  );
}
