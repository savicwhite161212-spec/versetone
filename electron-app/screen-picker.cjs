const cancelButton = document.getElementById("cancel");
cancelButton?.addEventListener("click", () => {
  void window.versetoneDesktop.cancelDisplaySource();
});

async function showSources() {
  const status = document.getElementById("status");
  const container = document.getElementById("sources");
  try {
    const sources =
      await window.versetoneDesktop.getDisplaySources();
    status.hidden = sources.length > 0;
    status.textContent =
      sources.length > 0 ? "" : "Paylaşılabilecek ekran veya pencere bulunamadı.";
    for (const source of sources) {
      const button = document.createElement("button");
      const image = document.createElement("img");
      const name = document.createElement("strong");
      const type = document.createElement("small");

      image.src = source.thumbnail;
      image.alt = "";
      name.textContent = source.name;
      type.textContent = source.type;
      button.append(image, name, type);
      button.addEventListener("click", async () => {
        button.disabled = true;
        status.hidden = false;
        status.textContent = "Ekran paylaşımı başlatılıyor…";
        const selected =
          await window.versetoneDesktop.selectDisplaySource(source.id);
        if (!selected) {
          status.textContent = "Ekran seçilemedi. Yeniden deneyebilirsin.";
          button.disabled = false;
        }
      });
      container.append(button);
    }
  } catch (error) {
    console.error("Paylaşım kaynakları alınamadı.", error);
    status.textContent = "Ekran listesi yüklenemedi. Yeniden deneyebilirsin.";
  }
}

void showSources();
