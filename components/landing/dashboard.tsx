import { Activity } from "lucide-react";
import { Card } from "@/components/ui/card";
import { DashboardDemo } from "./dashboard-demo";
import { SectionHeading } from "./shared";

export function Dashboard() {
  return <section id="dashboard-demo" className="sf-section">
    <div className="sf-container">
      <SectionHeading label="Dashboard AgriConnect" title="Lihat kondisi lahan dalam satu tampilan.">
        Jelajahi data simulasi dan coba pilihan mode pengairan.
      </SectionHeading>
      <Card className="sf-dashboard">
        <div className="sf-dash-top"><span className="sf-icon"><Activity size={21} aria-hidden="true" /></span><div><h3>Ringkasan lahan</h3><p>Pembaruan sampel terakhir · 08.30 WIB</p></div><span className="sf-demo">Demo</span></div>
        <DashboardDemo />
      </Card>
    </div>
  </section>;
}
