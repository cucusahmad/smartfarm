import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SectionHeading } from "./shared";

const questions = [
  ["Apa itu SmartFarm?", "SmartFarm adalah platform pertanian berbasis IoT untuk memantau kondisi air dan mengelola lahan, sensor, serta pengaturan pompa dari satu dashboard."],
  ["Bagaimana SmartFarm bekerja?", "Sensor ultrasonik mengukur ketinggian air. ESP32 mengirim pembacaan ke Firebase Realtime Database. Live Monitor menampilkan data yang diterima dan grafik pembacaan selama sesi."],
  ["Bagaimana sistem pengairan otomatis bekerja?", "Sistem mengevaluasi level air terhadap aturan pengairan. Dashboard saat ini menampilkan indikasi status otomatis berdasarkan level air. Integrasi pengendali pompa fisik masih dalam pengembangan."],
  ["Apakah bisa mengelola banyak lahan?", "Ya. Gunakan menu Kelola Lahan untuk menambahkan beberapa lahan dan mengelompokkan perangkatnya."],
  ["Apakah bisa menggunakan banyak sensor dan pompa?", "Ya. Anda bisa mengelola beberapa pompa dan sensor, lalu menghubungkannya sesuai konfigurasi lahan."],
  ["Apakah pompa dapat dikendalikan dari jarak jauh?", "Dashboard dapat menyimpan perubahan mode dan status pompa. Pengiriman perintah tersebut ke pompa fisik masih dalam pengembangan."],
  ["Apakah membutuhkan koneksi internet?", "Ya. ESP32 memerlukan akses internet untuk mengirim pembacaan ke Firebase, dan pengguna memerlukannya untuk mengakses dashboard serta pembaruan data."],
  ["Bagaimana cara mulai menggunakan SmartFarm?", "Pilih Mulai Sekarang dan masuk dengan akun SmartFarm yang tersedia. Setelah masuk, buka Kelola Lahan untuk menambahkan lahan dan perangkat, lalu buka Monitoring untuk melihat pembacaan."],
];

export function Faq() {
  return <section id="faq" className="sf-section">
    <div className="sf-container sf-split sf-faq">
      <SectionHeading label="FAQ" title="Pertanyaan yang sering diajukan." />
      <Accordion type="single" collapsible className="sf-accordion">
        {questions.map(([question, answer]) => <AccordionItem value={question} key={question} className="sf-accordion-item">
          <AccordionTrigger>{question}</AccordionTrigger><AccordionContent>{answer}</AccordionContent>
        </AccordionItem>)}
      </Accordion>
    </div>
  </section>;
}
