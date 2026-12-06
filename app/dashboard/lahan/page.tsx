import Link from "next/link";
import { db } from "@/lib/db";
import { readPumpStatuses } from "@/lib/pump-telemetry";
import { farmerScope, fieldScope, requireManager } from "@/lib/session";
import { DeleteDeviceForm } from "./delete-device-form";
import { DeleteFieldForm, FieldForm } from "./field-form";
import { paddyTypes } from "./paddy-types";
import { pumpMeasurements } from "./pump-fields";
import { PumpForm } from "./pump-form";
import { SensorForm } from "./sensor-form";
import { sensorTypes } from "./sensor-types";

export const instant = false;

const fieldsPath = "/dashboard/lahan";
const actionClass = "farm-button-secondary inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-semibold whitespace-nowrap";
const areaFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const pumpFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 });
const statusMessages = new Map([
  ["saved", "Lahan disimpan."],
  ["deleted", "Lahan dihapus."],
  ["pump-saved", "Pompa disimpan."],
  ["pump-deleted", "Pompa dihapus."],
  ["sensor-saved", "Sensor disimpan."],
  ["sensor-deleted", "Sensor dihapus."],
]);
const managementLabels = {
  pompa: "Kelola pompa",
  sensor: "Kelola sensor",
  ubah: "Ubah lahan",
} as const;

type ManagementView = keyof typeof managementLabels;

export default async function FieldsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; lahan?: string; kelola?: string; pompa?: string; edit?: string; pemilik?: string }>;
}) {
  const user = await requireManager();

  const [{ status, lahan, kelola, pompa, edit, pemilik }, fields, farmers] = await Promise.all([
    searchParams,
    db.farmField.findMany({
      where: fieldScope(user),
      orderBy: { id: "desc" },
      select: {
        id: true, name: true, area: true, address: true, commodity: true, soilType: true, paddyType: true, farmerId: true,
        farmer: { select: { namaPetani: true } },
        pumps: {
          orderBy: { id: "desc" },
          include: { sensors: { orderBy: { id: "desc" } } },
        },
      },
    }),
    db.petani.findMany({
      where: farmerScope(user),
      orderBy: { namaPetani: "asc" },
      select: { id: true, namaPetani: true, poktan: { select: { namaPoktan: true, userId: true } } },
    }),
  ]);

  const statusMessage = status && statusMessages.get(status);
  const assignableFarmers = farmers.filter((farmer) => farmer.poktan.userId !== null);
  const selectedField = fields.find((field) =>
    lahan ? String(field.id) === lahan : !!pompa && field.pumps.some((pump) => String(pump.id) === pompa),
  );
  const view = kelola ?? (pompa ? "sensor" : undefined);
  const managementView: ManagementView | undefined =
    view === "pompa" || view === "sensor" || view === "ubah" ? view : undefined;
  const pumpReadings = selectedField && managementView === "pompa"
    ? await readPumpStatuses(selectedField.pumps)
    : undefined;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Manajemen lahan</h1>
        <Link href={kelola === "tambah" ? fieldsPath : `${fieldsPath}?kelola=tambah#tambah-lahan`} className="farm-button-primary inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-bold">
          {kelola === "tambah" ? "Tutup formulir" : "+ Tambah lahan"}
        </Link>
      </div>

      {statusMessage && !selectedField && <p role="status" className="farm-text-accent mt-3">{statusMessage}</p>}
      {kelola === "tambah" && (
        <section id="tambah-lahan" className="farm-panel mt-6 scroll-mt-24 p-5 sm:p-6" aria-labelledby="field-create-title">
          <h2 id="field-create-title" className="text-xl font-bold">Tambah lahan</h2>
          <Link href="/dashboard/petani?dari=lahan#form-petani" className="farm-text-accent mt-3 inline-block underline">
            Tambah petani pemilik lahan
          </Link>
          {assignableFarmers.length > 0 && <FieldForm key={pemilik} farmers={assignableFarmers}
            defaultFarmerId={assignableFarmers.find((farmer) => farmer.id === pemilik)?.id} showGroup={user.role === "SUPERADMIN"} />}
        </section>
      )}

      <section className="mt-6" aria-labelledby="field-list">
        <h2 id="field-list" className="mb-3 text-xl font-bold">Daftar lahan</h2>
        {fields.length === 0 ? (
          <p className="farm-panel farm-text-muted p-5">Belum ada lahan tersimpan.</p>
        ) : (
          <div className="agri-table-scroll" tabIndex={0} role="region" aria-labelledby="field-list">
            <table aria-labelledby="field-list" className="agri-table">
              <thead>
                <tr className="farm-divider farm-text-muted border-b">
                  <th scope="col" className="px-4 py-3">Lahan</th>
                  <th scope="col" className="hidden px-4 py-3 md:table-cell">Luas</th>
                  <th scope="col" className="hidden px-4 py-3 md:table-cell">Komoditas</th>
                  <th scope="col" className="hidden px-4 py-3 md:table-cell">Perangkat</th>
                  <th scope="col" className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((field) => {
                  const sensorCount = field.pumps.reduce((count, pump) => count + pump.sensors.length, 0);
                  const area = `${areaFormat.format(field.area.toNumber())} m²`;
                  return (
                    <tr key={field.id} id={`lahan-${field.id}`} className="farm-divider scroll-mt-24 border-b last:border-b-0">
                      <th scope="row" className="px-4 py-4 align-top font-semibold wrap-anywhere md:min-w-36">
                        {field.name}
                        <span className="farm-text-muted mt-1 block font-normal">{field.address}</span>
                        <span className="farm-text-muted mt-1 block font-normal">Pemilik {field.farmer?.namaPetani ?? "belum ditetapkan"}</span>
                        <span className="farm-text-muted mt-2 block font-normal md:hidden">
                          {area} · {field.commodity}
                          <span className="mt-1 block">{field.pumps.length} pompa · {sensorCount} sensor</span>
                        </span>
                      </th>
                      <td className="hidden px-4 py-4 align-top whitespace-nowrap md:table-cell">{area}</td>
                      <td className="hidden px-4 py-4 align-top md:table-cell">{field.commodity}</td>
                      <td className="hidden px-4 py-4 align-top whitespace-nowrap md:table-cell">
                        <span className="block">{field.pumps.length} pompa</span>
                        <span className="farm-text-muted">{sensorCount} sensor</span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <div className="flex flex-col items-start gap-2 lg:flex-row lg:flex-wrap">
                          {(Object.keys(managementLabels) as ManagementView[]).map((action) => {
                            const selected = field.id === selectedField?.id && action === managementView;
                            return (
                              <Link
                                key={action}
                                prefetch={false}
                                href={`${fieldsPath}?lahan=${field.id}&kelola=${action}#kelola-lahan`}
                                aria-label={`${managementLabels[action]} untuk ${field.name}`}
                                aria-current={selected ? "true" : undefined}
                                className={`${actionClass} ${selected ? "farm-text-accent" : ""}`}
                              >
                                {managementLabels[action]}
                              </Link>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedField && managementView && (
        <section key={`${selectedField.id}-${managementView}`} id="kelola-lahan" className="farm-panel mt-6 scroll-mt-24 p-5 sm:p-6" aria-labelledby="management-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="wrap-anywhere">
              <h2 id="management-title" className="text-xl font-bold">{managementLabels[managementView]}</h2>
              <p className="farm-text-muted mt-1">{selectedField.name}</p>
            </div>
            <Link href={`${fieldsPath}#lahan-${selectedField.id}`} className={actionClass}>Kembali ke daftar</Link>
          </div>
          {statusMessage && <p role="status" className="farm-text-accent mt-3">{statusMessage}</p>}

          {managementView === "ubah" && (
            <>
              <p className="farm-text-muted mt-4 text-sm">
                {paddyTypes[selectedField.paddyType].name} · {paddyTypes[selectedField.paddyType].guidance}
              </p>
              <FieldForm farmers={farmers.filter((farmer) => farmer.poktan.userId !== null || farmer.id === selectedField.farmerId)}
                showGroup={user.role === "SUPERADMIN"} key={JSON.stringify([
                selectedField.name, selectedField.area.toString(), selectedField.address,
                selectedField.commodity, selectedField.soilType, selectedField.paddyType, selectedField.farmerId,
              ])} field={{
                id: selectedField.id,
                farmerId: selectedField.farmerId,
                name: selectedField.name,
                area: selectedField.area.toString(),
                address: selectedField.address,
                commodity: selectedField.commodity,
                soilType: selectedField.soilType,
                paddyType: selectedField.paddyType,
              }} />
              <DeleteFieldForm id={selectedField.id} name={selectedField.name} />
            </>
          )}

          {managementView === "pompa" && (
            <>
              {selectedField.pumps.length ? (
                <ul className="mt-4 space-y-3">
                  {selectedField.pumps.map((pump) => (
                    <li key={pump.id} id={`pompa-${pump.id}`} className="farm-divider scroll-mt-24 rounded-xl border p-4">
                      <details>
                        <summary className="cursor-pointer font-semibold wrap-anywhere">
                          {pump.name} · {pumpReadings?.get(pump.name)?.stale
                            ? "Status kedaluwarsa"
                            : pumpReadings?.get(pump.name)?.status_pompa
                              ? "Laporan terakhir: " + pumpReadings.get(pump.name)?.status_pompa
                              : "Status belum tersedia"}
                          {!pumpReadings?.get(pump.name)?.stale && pumpReadings?.get(pump.name)?.mode &&
                            ` · ${pumpReadings.get(pump.name)?.mode}`}
                        </summary>
                        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                          {[
                            ["Jenis pompa", pump.pumpType],
                            ["Sumber tenaga", pump.powerSource],
                            ...pumpMeasurements.map(({ key, label, unit }) => [
                              label, `${pumpFormat.format(pump[key].toNumber())} ${unit || pump.powerUnit}`,
                            ]),
                          ].map(([label, value]) => (
                            <div key={label} className="wrap-anywhere">
                              <dt className="farm-text-muted">{label}</dt>
                              <dd>{value}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                      {edit === String(pump.id) && (
                        <PumpForm fieldId={selectedField.id} pump={{
                          id: pump.id,
                          name: pump.name,
                          pumpType: pump.pumpType,
                          powerSource: pump.powerSource,
                          powerUnit: pump.powerUnit,
                          power: pump.power.toString(),
                          inlet: pump.inlet.toString(),
                          outlet: pump.outlet.toString(),
                          flowRate: pump.flowRate.toString(),
                          maxHead: pump.maxHead.toString(),
                          automatic: pump.automatic,
                          active: pump.active,
                        }} />
                      )}
                      <div className="mt-3 flex flex-wrap items-start gap-2">
                        <Link className={actionClass} href={`${fieldsPath}?lahan=${selectedField.id}&kelola=pompa${edit === String(pump.id) ? "" : `&edit=${pump.id}`}#pompa-${pump.id}`}>
                          {edit === String(pump.id) ? "Batal edit" : "Edit pompa"}
                        </Link>
                        <DeleteDeviceForm kind="pompa" parentId={selectedField.id} id={pump.id} name={pump.name} sensorCount={pump.sensors.length} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="farm-text-muted mt-4 text-sm">Belum ada pompa di lahan ini.</p>}
              <details open={selectedField.pumps.length === 0 ? true : undefined} className="farm-divider mt-4 border-t pt-4">
                <summary className="farm-text-accent cursor-pointer font-semibold">Tambah pompa</summary>
                <PumpForm key={selectedField.pumps[0]?.id} fieldId={selectedField.id} />
              </details>
            </>
          )}

          {managementView === "sensor" && (
            selectedField.pumps.length ? (
              <ul className="mt-4 space-y-3">
                {selectedField.pumps.map((pump) => (
                  <li key={pump.id} id={`sensor-pompa-${pump.id}`} className="farm-divider scroll-mt-24 rounded-xl border p-4">
                    <details open={selectedField.pumps.length === 1 || pompa === String(pump.id) ? true : undefined}>
                      <summary className="cursor-pointer font-semibold wrap-anywhere">{pump.name} · {pump.sensors.length} sensor</summary>
                      {pump.sensors.length ? (
                        <ul className="mt-3 space-y-3 text-sm">
                          {pump.sensors.map((sensor) => (
                            <li key={sensor.id} id={`sensor-${sensor.id}`} className="farm-divider scroll-mt-24 border-b pb-3 wrap-anywhere">
                              <p className="font-semibold">{sensor.name}</p>
                              <p>{sensorTypes[sensor.type].name} ({sensor.type})</p>
                              <p className="farm-text-muted">{sensorTypes[sensor.type].usage}</p>
                              {edit === String(sensor.id) && <SensorForm pumpId={pump.id} sensor={sensor} />}
                              <div className="mt-2 flex flex-wrap items-start gap-2">
                                <Link className={actionClass} href={`${fieldsPath}?pompa=${pump.id}${edit === String(sensor.id) ? "" : `&edit=${sensor.id}`}#sensor-${sensor.id}`}>
                                  {edit === String(sensor.id) ? "Batal edit" : "Edit sensor"}
                                </Link>
                                <DeleteDeviceForm kind="sensor" parentId={pump.id} id={sensor.id} name={sensor.name} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="farm-text-muted mt-3 text-sm">Belum ada sensor pada pompa ini.</p>}
                      <SensorForm key={pump.sensors[0]?.id} pumpId={pump.id} />
                    </details>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4">
                <p className="farm-text-muted mb-3 text-sm">Tambahkan pompa terlebih dahulu untuk memasang sensor.</p>
                <Link href={`${fieldsPath}?lahan=${selectedField.id}&kelola=pompa#kelola-lahan`} className={actionClass}>
                  Tambah pompa
                </Link>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
}
