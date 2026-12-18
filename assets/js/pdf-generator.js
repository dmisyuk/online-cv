function printTarget() {
  const button = document.getElementById("pdfButton");
  return (button && button.getAttribute("data-print-url")) || "print/";
}

function printResume() {
  const printWindow = window.open(printTarget(), "_blank");
  if (!printWindow) {
    return;
  }
  printWindow.onload = function () {
    printWindow.focus();
    printWindow.print();
  };
}

function generatePDF() {
  const button = document.getElementById("pdfButton");
  if (button) {
    button.disabled = true;
  }

  fetch(printTarget())
    .then((response) => {
      if (!response.ok) {
        throw new Error("Could not load the print view");
      }
      return response.text();
    })
    .then((html) => {
      const parsed = new DOMParser().parseFromString(html, "text/html");
      const wrapper = parsed.querySelector(".wrapper");
      if (!wrapper) {
        throw new Error("Print layout was empty");
      }

      const host = document.createElement("div");
      host.className = "pdf-export-host";
      host.appendChild(document.importNode(wrapper, true));
      document.body.appendChild(host);

      const nameEl = document.querySelector(".name");
      const name = nameEl ? nameEl.textContent.trim() : "Resume";
      const filename = name.replace(/\s+/g, "_") + "_Resume.pdf";

      return html2pdf()
        .set({
          margin: [8, 8, 8, 8],
          filename: filename,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            letterRendering: true,
            windowWidth: 1000
          },
          jsPDF: {
            unit: "mm",
            format: "a4",
            orientation: "portrait"
          },
          pagebreak: {
            mode: ["css", "legacy"],
            avoid: [".item", ".skill-group", ".profile-container"]
          }
        })
        .from(host)
        .save()
        .then(() => {
          host.remove();
        });
    })
    .catch((error) => {
      console.error(error);
      const host = document.querySelector(".pdf-export-host");
      if (host) {
        host.remove();
      }
    })
    .then(() => {
      if (button) {
        button.disabled = false;
      }
    });
}
