const sqlite3 = require('@journeyapps/sqlcipher').verbose();
const path = require('path');
const keytar = require('keytar');
const { app } = require('electron');
const crypto = require('crypto');

//app.getPath('userData')
const SERVICE_NAME = 'MyBackupApp';
const ACCOUNT_NAME = 'db_encryption_key';

const dbPath = path.join(__dirname, 'backup.db');
const db = new sqlite3.Database(dbPath);

async function initializeDatabase() {
let secureKey;

if (app.isPackaged) {
      // Intentar obtener la llave del llavero nativo
      secureKey = await keytar.getPassword(SERVICE_NAME, ACCOUNT_NAME);

      // Si no existe, es la primera ejecución: crear una y guardarla
      if (!secureKey) {
          secureKey = crypto.randomBytes(32).toString('hex');
          await keytar.setPassword(SERVICE_NAME, ACCOUNT_NAME, secureKey);
          console.log("Nueva llave de cifrado generada y guardada en el llavero.");
          console.log("Database encrypted mode: ON");
      }
  } else {
      // En desarrollo puedes usar una fija o ninguna
      secureKey = '';
      console.log("Database encrypted mode: OFF (Development)");
  }

db.serialize(() => {
    // 1. Intentar abrir con la clave
    // Nota: Si la DB ya existe, esto la desbloquea. Si es nueva, establece la clave para el futuro.

    db.run(`PRAGMA key = '${secureKey}'`);
    //db.run("PRAGMA key = 'mi_contraseña_super_secreta'");

    // 2. Validar si la base de datos es accesible (prueba de integridad)
    db.get("SELECT count(*) FROM sqlite_master", (err) => {
        if (err) {
            console.error("Error de autenticación o base de datos corrupta:", err);
            return;
        }
        console.log("Conexión cifrada establecida con éxito.");
    });

    // 3. Crear las tablas SOLO si no existen
    // El comando 'IF NOT EXISTS' de SQL es tu mejor amigo aquí.
    
    db.run(`CREATE TABLE IF NOT EXISTS filesystems (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          driver TEXT NOT NULL CHECK(
              driver IN ('local', 's3', 'ftp', 'sftp', 'dropbox', 'google_drive', 'onedrive')
          ),
          configuration TEXT NOT NULL,        -- JSON storage
          is_cloud BOOLEAN DEFAULT 0,
          is_default BOOLEAN DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS backups (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          filesystem_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          source_path TEXT NOT NULL,
          target_path TEXT DEFAULT '/',
          exclude_patterns TEXT,
          compression_enabled BOOLEAN DEFAULT 0,
          encryption_enabled BOOLEAN DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (filesystem_id) REFERENCES filesystems(id) ON DELETE RESTRICT
      );
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS backup_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER,
        status TEXT,
        execution_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(task_id) REFERENCES tasks(id)
      );
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS tasks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          task_name TEXT NOT NULL,
          task_type TEXT NOT NULL CHECK(
              task_type IN ('backup', 'purge', 'sync', 'archive')
          ) DEFAULT 'backup',
          cron_expression TEXT,
          next_run_at DATETIME,
          last_run_at DATETIME,
          is_active BOOLEAN DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS task_backup (
          task_id INTEGER NOT NULL,
          backup_id INTEGER NOT NULL,
          execution_order INTEGER DEFAULT 0,
          PRIMARY KEY (task_id, backup_id),
          FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
          FOREIGN KEY (backup_id) REFERENCES backups(id) ON DELETE CASCADE
      );
    `);


    db.run(`CREATE TABLE IF NOT EXISTS task_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          task_id INTEGER NOT NULL,
          status TEXT CHECK(status IN ('success', 'failed', 'warning', 'running')) DEFAULT 'running',
          started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          finished_at DATETIME,
          total_files_processed INTEGER DEFAULT 0,
          total_bytes_transferred INTEGER DEFAULT 0,
          error_log TEXT,
          execution_mode TEXT CHECK(execution_mode IN ('auto', 'manual')) DEFAULT 'auto',
          FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      );
    `);

    db.run(`CREATE TABLE IF NOT EXISTS backup_validation_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          backup_id INTEGER NOT NULL,
          validated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          result TEXT CHECK(result IN ('passed', 'corrupted')) DEFAULT 'passed',
          files_checked INTEGER DEFAULT 0,
          details TEXT,
          FOREIGN KEY (backup_id) REFERENCES backups(id) ON DELETE CASCADE
      );
    `);
    db.run(`CREATE TABLE IF NOT EXISTS encryption_keys (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          key_name TEXT NOT NULL,
          encryption_method TEXT NOT NULL DEFAULT 'aes-256-gcm',
          key_hash TEXT NOT NULL,
          is_active BOOLEAN DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    db.run(`CREATE TABLE IF NOT EXISTS temporary_jobs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          task_id INTEGER NOT NULL,
          payload TEXT NOT NULL, 
          attempts INTEGER DEFAULT 0,
          next_retry_at DATETIME,
          last_error TEXT,
          priority INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      );
    `);

    db.run(`CREATE TABLE IF NOT EXISTS notifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          level TEXT CHECK(level IN ('info', 'success', 'warning', 'critical')),
          title TEXT NOT NULL,
          message TEXT,
          is_read BOOLEAN DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    db.run(`
      CREATE TRIGGER IF NOT EXISTS update_task_last_run
      AFTER UPDATE ON task_history
      FOR EACH ROW
      WHEN NEW.status IN ('success', 'warning')
      BEGIN
          UPDATE tasks 
          SET last_run_at = NEW.finished_at 
          WHERE id = NEW.task_id;
      END;
    `);

});
return db
}
module.exports = initializeDatabase();