const { app, BrowserWindow, Tray, Menu, nativeImage,ipcMain } = require('electron');
const AutoLaunch = require('auto-launch');
const path = require('path');
const db = require('./src/database/db'); // Importamos la conexión a la base de datos cifrada

let win;
let tray = null;

function createWindow() {
    // Creamos la ventana pero la mantenemos oculta al principio si quieres
    win = new BrowserWindow({
        width: 1350,
        height: 720,
        minWidth:1080,
        minHeight:720,
        title: "Backup Manager Pro",
        show: true, // Cambia a false si quieres que arranque minimizada en el Tray
        icon: path.join(__dirname, 'src/public/img/icon.png'),
        frame: false,
        transparent:true,
        titleBarStyle: 'hidden',
        
        webPreferences: {
            nodeIntegration: true,
            //contextIsolation: false, // Permitimos usar require() en el HTML por ahora
            preload: path.join(__dirname, 'preload.js')
        },
    });

    Menu.setApplicationMenu(null)
    
    win.setMenuBarVisibility(false)

    win.webContents.openDevTools();

    win.maximize()

    win.setMenu(null)

    win.setIcon(path.join(__dirname, 'src/public/img/icon.png'));

    win.loadFile('./src/renderer/index.html');

    // IMPORTANTE: Al darle a la "X", no cerramos la app, solo la ocultamos
    win.on('close', (event) => {
        if (!app.isQuiting) {
            event.preventDefault();
            win.hide();
        }
        return false;
    });

    ipcMain.handle('menu:close', () => {
        app.quit()
        /*if (!app.isQuiting) {
            event.preventDefault();
            win.hide();
        }
        return false;*/
    })

    ipcMain.handle('menu:quit', () => {
        app.isQuiting = true;
        app.quit();
    })

    ipcMain.handle('menu:minimize', () => {
        win.minimize()
    })

    ipcMain.handle('menu:maximize', () => {
        if(win.isMaximized()==true){
            win.unmaximize()
        }else{
            win.maximize()
        }
        
    })
}

app.whenReady().then(() => {
    createWindow();


    if (app.isPackaged) {
        const backupAutoLauncher = new AutoLaunch({
            name: 'TuAppDeBackup',
            path: app.getPath('exe'),
        });

        backupAutoLauncher.isEnabled().then((isEnabled) => {
            if (!isEnabled) backupAutoLauncher.enable();
        }).catch(err => console.error(err));
    } else {
        console.log("Modo desarrollo: Inicio automático desactivado para evitar molestias.");
    }

    // --- CONFIGURACIÓN DEL TRAY ---
    const icon = nativeImage.createFromPath(path.join(__dirname, 'src/public/img/icon-small.png'));
    tray = new Tray(icon);

    // Menú que sale al dar click derecho al icono
    const contextMenu = Menu.buildFromTemplate([
        { 
            label: 'Abrir Panel de Control', 
            click: () => win.show() 
        },
        { 
            label: 'Ejecutar Backups ahora', 
            click: () => {
                console.log("Disparando backups manualmente...");
                // Aquí llamaremos a tu lógica de backup más adelante
            }
        },
        { 
            label: 'Ver Backups', 
            click: () => {
                console.log("Disparando backups manualmente...");
                // Aquí llamaremos a tu lógica de backup más adelante
            }
        },
        { 
            label: 'Ver Logs de errors', 
            click: () => {
                console.log("Disparando backups manualmente...");
                // Aquí llamaremos a tu lógica de backup más adelante
            }
        },
        { type: 'separator' },
        { 
            label: 'Salir', 
            click: () => {
                app.isQuiting = true; // Variable para permitir el cierre real
                app.quit();
            } 
        }
    ]);

    tray.setToolTip('Mi Gestor de Backups');
    tray.setContextMenu(contextMenu);

    // Al dar click normal (izquierdo) al icono, alternamos entre mostrar y ocultar
    tray.on('click', () => {
        if (win.isVisible()) {
            win.hide();
        } else {
            win.show();
            win.focus();
        }
    });
});

// Cerrar cuando todas las ventanas se cierren (excepto en macOS)
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});