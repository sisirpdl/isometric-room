export const RESUME_URL = '/resume.pdf';

/** Opens the print window for the resume without leaving the page. */
export function printResume() {
	document.getElementById('print-iframe')?.remove();
	const iframe = document.createElement('iframe');
	iframe.id = 'print-iframe';
	iframe.title = 'Resume to print';
	// It must have a size, or browsers skip drawing the PDF
	iframe.style.cssText =
		'position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0.01;pointer-events:none;border:0';
	iframe.onload = () => {
		// The PDF viewer needs a moment before it can print
		setTimeout(() => {
			try {
				iframe.contentWindow?.focus();
				iframe.contentWindow?.print();
			} catch {
				window.open(RESUME_URL, '_blank');
			}
		}, 1000);
	};
	iframe.src = RESUME_URL;
	document.body.appendChild(iframe);
}
