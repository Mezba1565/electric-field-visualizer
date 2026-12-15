# Electric Field & Equipotential Lab

**Lab:** PHY-103 Physics-II Lab · **Stack:** HTML5 Canvas, vanilla JavaScript · **Install:** nothing – open `index.html`

In the Physics-II lab, equipotential lines are traced by hand with a probe on conducting paper. This project
does the same experiment in the browser for **any arrangement of point charges**: place charges, drag them
around, and see the **electric field lines**, **equipotential lines**, a **potential heat-map** and live
**E / V readings** at the mouse. You can also release a test charge and watch it move under **F = qE**.

![screenshot](docs/screenshot.png)

## Features
- Click to add +1 nC, Shift+Click for −1 nC, drag to move, scroll to change charge (±6 nC), double-click to delete
- Field lines traced with **4th-order Runge–Kutta** integration, with direction arrows
- Equipotential contours from a potential grid using the **marching squares** algorithm
- Potential heat-map and a grid of field vectors (colour = strength, log scale)
- Probe panel: position, |E| (N/C), direction (°), V (volts), using k = 8.99×10⁹ and 1 px = 1 cm
- Presets: dipole, two like charges, quadrupole, parallel-plate capacitor, single charge
- Test charges (press **T**) that accelerate along the field and leave a trail

## Physics used
- Coulomb field: **E = k q / r²** (vector sum over all charges, superposition)
- Potential: **V = k q / r** (scalar sum)
- Field lines are tangent to E; equipotentials are always perpendicular to field lines – visible on screen
- Parallel plates show a nearly uniform field between the plates, as in a capacitor

## Files
| File | What it is |
|------|-----------|
| `index.html` | Page layout and controls |
| `style.css` | Styling |
| `physics.js` | Pure physics: field, potential, RK4 line tracing, marching squares |
| `app.js` | Drawing, mouse/keyboard interaction, test-charge animation |
