export const tables = ["posko", "posko_staff", "survivors", "devices", "telemetry_logs", "haptic_events"];

export function transferRow(table, row, restoreCoordinator = false) {
  const data = { ...row };
  if (table === "posko" && !restoreCoordinator) delete data.staff_coordinator_id;
  // Local credentials and auth.users IDs do not belong to the cloud identity store.
  if (table === "posko_staff") {
    delete data.password;
    delete data.password_hash;
    delete data.auth_user_id;
  }
  return data;
}

export async function transfer(client, cloud, progress) {
  async function copy(table, coordinators = false) {
    let lastId = null;
    while (true) {
      const { rows } = await client.query(
        `SELECT * FROM public.${table} WHERE ($1::uuid IS NULL OR id > $1) ORDER BY id LIMIT 200`, [lastId]
      );
      if (!rows.length) break;
      const payload = rows.map(row => coordinators
        ? { id: row.id, staff_coordinator_id: row.staff_coordinator_id }
        : transferRow(table, row));
      if (coordinators) {
        for (const row of payload) {
          const { error } = await cloud.from(table).update({ staff_coordinator_id: row.staff_coordinator_id }).eq("id", row.id);
          if (error) throw new Error(`${table} (koordinator): ${error.message}`);
        }
      } else {
        const { error } = await cloud.from(table).upsert(payload, { onConflict: "id" });
        if (error) throw new Error(`${table}: ${error.message}`);
        progress[table] = (progress[table] || 0) + rows.length;
      }
      lastId = rows.at(-1).id;
    }
  }
  await copy("posko");
  await copy("posko_staff");
  await copy("posko", true);
  for (const table of tables.slice(2)) await copy(table);
}
