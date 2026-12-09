import HostView from "@/components/host/HostView";

export default async function HostPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  return <HostView sessionId={sessionId} />;
}
