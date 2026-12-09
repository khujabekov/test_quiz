import AdminProvider from "@/components/admin/AdminProvider";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-100 via-sky-50 to-amber-50 text-slate-900">
      <AdminProvider>{children}</AdminProvider>
    </div>
  );
}
