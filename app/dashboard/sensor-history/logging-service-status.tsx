import { jakartaDateTime } from "@/lib/sensor-history";

export function LoggingServiceStatus({ checkedAt, errors, now }: { checkedAt?: Date; errors?: number; now: Date }) {
  const recent = checkedAt && now.getTime() - checkedAt.getTime() < 90_000;
  return (
    <p className="farm-text-muted text-sm">
      Layanan logging {recent ? errors ? "mengalami gangguan" : "aktif" : "belum mengirim heartbeat terbaru"}
      {checkedAt && ` · diperiksa ${jakartaDateTime.format(checkedAt)} WIB`}
    </p>
  );
}
