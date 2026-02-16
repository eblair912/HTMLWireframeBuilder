# Wireframe Builder

A simple Single Page Application (SPA) for creating website wireframes with drag-and-drop functionality.

## Features

- **Add Sections**: Quickly add common HTML5 sections (header, nav, main, section, article, aside, footer, div)
- **Drag & Drop**: Reorder sections by dragging them
- **Editable Labels**: Click on any section label to edit it
- **Remove Sections**: Remove unwanted sections with a single click
- **Export Options**:
  - Export as PNG image
  - Export as JSON file
- **Auto-Save**: Your wireframe is automatically saved in the browser's localStorage
- **Responsive Design**: Works on desktop and mobile devices

## How to Use

1. Open `index.html` in your web browser
2. Click the buttons on the left sidebar to add sections to your wireframe
3. Drag sections to reorder them
4. Click on section labels to edit the text
5. Click the × button to remove unwanted sections
6. Export your wireframe as an image or JSON file when done

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript
- html2canvas (for image export)

## Browser Compatibility

Works in all modern browsers that support:
- HTML5
- CSS3 Flexbox
- ES6 JavaScript
- localStorage API
- Drag and Drop API

## Export Formats

### PNG Image
Creates a visual representation of your wireframe that can be shared or included in documentation.

### JSON
Exports the wireframe structure as JSON data that can be:
- Imported later (future feature)
- Used by other tools
- Version controlled
- Shared with team members

## License

Free to use and modify.
