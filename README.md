# OpenIFC

A light, offline IFC viewer for Windows, made to check the files exported from Revit and other BIM software.
Double click an `.ifc` and look at it: no account, no upload, no project to set up. The interface is in English and Portuguese.

![A house colored by class, cut at a level, with the properties of one wall](docs/window.png)

**[Download the installer](https://github.com/almeida-andre/OpenIFC/releases/latest)** (Windows 10 or 11, 64-bit)

## What it does

- **Opens fast.** The first time a file is converted; after that it opens from a copy kept on the computer, until the IFC changes.

  | File | First time | Again |
  |---|---|---|
  | IFC2x3, 60 MB, 4,188 elements | 3.5 s | 0.7 s |
  | IFC4, 144 MB, 26,414 elements | 15 s | 1.1 s |

  Measured on a laptop with integrated Intel graphics.
- **Structure** by level, class or model, with search by name, class or GUID.
- **Properties** of the element: property sets, type properties, quantities, materials, volume and overall size. Click a value to copy it.
- **Color by class or property** in one click, with a legend. Colors were checked for color blindness.
- **Cut** along X, Y or at an elevation, and a **plan cut** at 1.20 m above any level.
- **Measure** with snapping to vertices and edges, in mm, cm or m.
- **Isolate, hide, X-ray**, perspective or orthographic, light and dark themes.
- **Several models together**, lined up by their coordinates.

![Plan cut of the first floor, 1.20 m above the level](docs/plan.png)

It only reads: the `.ifc` is never changed, and nothing leaves the computer. There is no clash detection, BCF or editing.

## Install

1. Download `OpenIFC-Setup-<version>.exe` from [Releases](https://github.com/almeida-andre/OpenIFC/releases/latest) and run it. It installs for the
   current user, without administrator rights.
2. The installer is not signed, so Windows may show a SmartScreen warning: **More info > Run anyway**.
3. To open `.ifc` files with a double click, right-click one, choose **Open with > Choose another app > OpenIFC > Always**.
   The installer does not change your default program.

It needs the [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0) (the installer checks for it) and Microsoft WebView2, which
Windows 11 already has.

No IFC at hand? Try [`samples/small-house.ifc`](samples/small-house.ifc).

## Keys

| Key | | Key | |
|---|---|---|---|
| `V` | Select | `F` | Zoom to the selection, or to everything |
| `M` | Measure | `O` | Orthographic or perspective |
| `C` | Cut | `E` | Edges, shaded, X-ray |
| `P` | Color by class or property | `T` | Light or dark theme |
| `I` | Isolate | `L` | English or Portuguese |
| `H` | Hide | `Ctrl+O` | Open |
| `A` | Show all | `Ctrl+F` | Search |
| `Del` | Remove the last measurement | `Esc` | Cancel, clear the selection |

The first time, the app starts in the language of Windows (Portuguese, or English for any other). Change it with `L` or the **EN / PT** button at the top right.

## How it works

A small C# window (WPF, .NET 8) shows a local page in WebView2. The page is plain JavaScript modules: no bundler, no framework.

| Path | |
|---|---|
| `src/OpenIFC` | the window: finds the files and gives them to the page |
| `web/ifc-read.js` | reads names, levels, properties, quantities and materials straight from the IFC text |
| `web/convert.worker.js`, `web/open.js` | background conversion of the geometry, and the copies kept |
| `web/scene.js` | the 3D view |
| `web/app.js`, `web/color.js`, `web/model.js` | the interface |
| `web/i18n.js` | the texts in both languages |

## Build

You need Windows, Node.js, the .NET 8 SDK and [Inno Setup](https://jrsoftware.org/isinfo.php) 6 or 7.

```powershell
.\build.ps1
```

It runs the tests, publishes the app to `publish\` and writes the installer to `dist\`.

## Limits

- Not tested yet: files over 144 MB and IFC4x3. Please [open an issue](https://github.com/almeida-andre/OpenIFC/issues) if one does not open.
- Metric units only.

## Credits

IFC reading and 3D with libraries by [That Open Company](https://thatopen.com): `web-ifc` and `fragments`. Also uses [three.js](https://threejs.org).

## License

[MIT](LICENSE). The libraries keep their own licenses: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
