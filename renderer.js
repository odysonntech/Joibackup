window.addEventListener("DOMContentLoaded", () => {
        const menubar = document.querySelector("x-menubar");
        
        // Xel usa un Shadow Root. Necesitamos entrar en él para cambiar el layout.
        if (menubar && menubar.shadowRoot) {
            const container = menubar.shadowRoot.querySelector("#container");
            if (container) {
                // Forzamos al contenedor interno a ser un flexbox que permita expansión
                container.style.display = "flex";
                container.style.width = "100%";
            }
        }

        // Aplicamos el estilo directamente al x-box por si el CSS externo falla
        const box = document.querySelector("x-menubar > x-box");
        if (box) {
            box.style.flex = "1";
            box.style.display = "flex";
            box.style.minWidth = "0";
        }
});
    
document.getElementById('close').addEventListener('click', async () => {
    await window.menu.close()
})

document.getElementById('quit').addEventListener('click', async () => {
    await window.menu.close()
})

document.getElementById('quit_app').addEventListener('click', async () => {
    await window.menu.quit()
})
  
document.getElementById('minimize').addEventListener('click', async () => {
    await window.menu.minimize()
})

document.getElementById('maximize').addEventListener('click', async () => {
    await window.menu.maximize()
})