/** jsdom kann kein Canvas und schreibt bei jedem getContext() eine Meldung. Hier liefert es still null, wie ohne Grafik. */
if (typeof HTMLCanvasElement !== 'undefined') HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
