// State management
let sections = [];
let draggedElement = null;
let resizingElement = null;
let resizeData = null;
let selectedSection = null;
let rowGroups = []; // Track which sections are in the same row

// DOM elements
const canvas = document.getElementById('canvas');
const addButtons = document.querySelectorAll('.add-btn');
const addCustomBtn = document.getElementById('addCustomBtn');
const exportBtn = document.getElementById('exportBtn');
const exportJsonBtn = document.getElementById('exportJsonBtn');
const importJsonBtn = document.getElementById('importJsonBtn');
const importJsonInput = document.getElementById('importJsonInput');
const shareBtn = document.getElementById('shareBtn');
const clearBtn = document.getElementById('clearBtn');
const screenSizeSelect = document.getElementById('screenSizeSelect');
const paddingRange = document.getElementById('paddingRange');
const gapRange = document.getElementById('gapRange');
const paddingValue = document.getElementById('paddingValue');
const gapValue = document.getElementById('gapValue');
// Style controls
const sectionBgColorInput = document.getElementById('sectionBgColor');
const sectionBorderEnabledInput = document.getElementById('sectionBorderEnabled');
const sectionBorderColorInput = document.getElementById('sectionBorderColor');
const sectionBorderWidthInput = document.getElementById('sectionBorderWidth');
const sectionBorderRadiusInput = document.getElementById('sectionBorderRadius');
const sectionBorderWidthValue = document.getElementById('sectionBorderWidthValue');
const sectionBorderRadiusValue = document.getElementById('sectionBorderRadiusValue');
const sectionTextColorInput = document.getElementById('sectionTextColor');

let styleOptions = {
    bgColor: '#f8f9fa',
    borderEnabled: true,
    borderColor: '#667eea',
    borderWidth: 2,
    borderRadius: 8,
    textColor: '#667eea'
};

function applyStyleOptions(options) {
    if (!canvas) return;
    canvas.style.setProperty('--section-bg', options.bgColor);
    canvas.style.setProperty('--section-border-color', options.borderColor);
    const widthValue = options.borderEnabled ? `${options.borderWidth}px` : '0px';
    canvas.style.setProperty('--section-border-width', widthValue);
    canvas.style.setProperty('--section-border-radius', `${options.borderRadius}px`);
    canvas.style.setProperty('--section-text-color', options.textColor);
}

function saveStyleToStorage() {
    try {
        localStorage.setItem('wireframe-style', JSON.stringify(styleOptions));
    } catch (e) {
        console.warn('Failed to save style options:', e);
    }
}

function loadStyleFromStorage() {
    const saved = localStorage.getItem('wireframe-style');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            styleOptions = { ...styleOptions, ...parsed };
        } catch (e) {
            console.warn('Failed to load style options:', e);
        }
    }
    // Reflect in UI
    if (sectionBgColorInput) sectionBgColorInput.value = styleOptions.bgColor;
    if (sectionBorderEnabledInput) sectionBorderEnabledInput.checked = !!styleOptions.borderEnabled;
    if (sectionBorderColorInput) sectionBorderColorInput.value = styleOptions.borderColor;
    if (sectionBorderWidthInput) sectionBorderWidthInput.value = String(styleOptions.borderWidth);
    if (sectionBorderRadiusInput) sectionBorderRadiusInput.value = String(styleOptions.borderRadius);
    if (sectionBorderWidthValue) sectionBorderWidthValue.textContent = String(styleOptions.borderWidth);
    if (sectionBorderRadiusValue) sectionBorderRadiusValue.textContent = String(styleOptions.borderRadius);
    if (sectionTextColorInput) sectionTextColorInput.value = styleOptions.textColor;
    applyStyleOptions(styleOptions);
}

function resetStyleOptions() {
    // Reset to defaults
    styleOptions = {
        bgColor: '#f8f9fa',
        borderEnabled: true,
        borderColor: '#667eea',
        borderWidth: 2,
        borderRadius: 8,
        textColor: '#667eea'
    };
    // Reflect in UI
    if (sectionBgColorInput) sectionBgColorInput.value = styleOptions.bgColor;
    if (sectionBorderEnabledInput) sectionBorderEnabledInput.checked = !!styleOptions.borderEnabled;
    if (sectionBorderColorInput) sectionBorderColorInput.value = styleOptions.borderColor;
    if (sectionBorderWidthInput) sectionBorderWidthInput.value = String(styleOptions.borderWidth);
    if (sectionBorderRadiusInput) sectionBorderRadiusInput.value = String(styleOptions.borderRadius);
    if (sectionBorderWidthValue) sectionBorderWidthValue.textContent = String(styleOptions.borderWidth);
    if (sectionBorderRadiusValue) sectionBorderRadiusValue.textContent = String(styleOptions.borderRadius);
    if (sectionTextColorInput) sectionTextColorInput.value = styleOptions.textColor;
    // Apply and persist
    applyStyleOptions(styleOptions);
    saveStyleToStorage();
}

function parsePixelValue(value) {
    if (!value) {
        return 0;
    }
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function getCanvasGap() {
    const styles = window.getComputedStyle(canvas);
    const rowGap = parsePixelValue(styles.rowGap);
    if (rowGap) {
        return rowGap;
    }
    const gapValue = styles.gap;
    if (!gapValue) {
        return 0;
    }
    const [firstToken] = gapValue.split(' ');
    return parsePixelValue(firstToken);
}

// Column grouping helpers
function ensureColumnRoot(section) {
    if (!section.columnRoot) {
        section.columnRoot = section.id;
    }
    return section.columnRoot;
}

function getColumnRootId(section) {
    return ensureColumnRoot(section);
}

function getColumnSectionsByRoot(rootId) {
    return sections.filter(s => ensureColumnRoot(s) === rootId);
}

function getColumnSectionsInDomOrder(rootId) {
    return sections.filter(section => ensureColumnRoot(section) === rootId);
}

function setColumnRoot(section, rootId) {
    section.columnRoot = rootId;
}

function setRowGroupForColumn(rootId, groupId) {
    const columnSections = getColumnSectionsByRoot(rootId);
    columnSections.forEach(section => {
        section.rowGroup = groupId || null;
    });
}

function setColumnInlineState(rootId, inline) {
    const columnSections = getColumnSectionsByRoot(rootId);
    columnSections.forEach(section => {
        section.inline = inline;
        if (inline) {
            if (!section.width || section.width === null) {
                section.width = 300;
            }
        } else {
            section.width = null;
        }
    });
}

function reconcileRowGroupInlineStates(groupId) {
    if (!groupId) return;
    const groupSections = sections.filter(s => s.rowGroup === groupId);
    if (groupSections.length === 0) return;
    const uniqueRoots = Array.from(new Set(groupSections.map(s => getColumnRootId(s))));
    const shouldInline = uniqueRoots.length > 1; // Inline when more than one column in the row
    uniqueRoots.forEach(rootId => setColumnInlineState(rootId, shouldInline));
}

function createRowGroupWrapper(groupId, gapValue) {
    const wrapper = document.createElement('div');
    wrapper.className = 'row-group';
    wrapper.dataset.rowGroup = groupId;
    wrapper.style.gap = gapValue;
    wrapper.style.alignItems = 'stretch';
    wrapper.style.width = '100%';
    return {
        wrapper,
        columns: new Map(),
        gapValue
    };
}

function ensureColumnWrapper(context, section) {
    const rootId = getColumnRootId(section);
    let column = context.columns.get(rootId);
    if (!column) {
        column = document.createElement('div');
        column.className = 'column-stack';
        column.dataset.columnRoot = rootId;
        column.style.display = 'flex';
        column.style.flexDirection = 'column';
        column.style.alignItems = 'stretch';
        column.style.gap = context.gapValue;
        context.columns.set(rootId, column);
        context.wrapper.appendChild(column);
    }

    if (section.inline && section.width) {
        column.style.width = section.width + 'px';
        column.style.flex = '0 0 auto';
    } else {
        column.style.width = '100%';
        column.style.flex = '1 1 0';
    }

    return column;
}

function createSectionElement(section) {
    const sectionEl = document.createElement('div');
    sectionEl.className = 'wireframe-section';
    sectionEl.dataset.id = section.id;
    sectionEl.draggable = true;

    const height = section.height || 60;
    sectionEl.style.height = height + 'px';
    if (section.width && section.inline) {
        sectionEl.style.width = section.width + 'px';
    } else {
        sectionEl.style.width = '100%';
    }
    const currentPadding = paddingRange ? parseInt(paddingRange.value, 10) : 15;
    sectionEl.style.padding = Number.isNaN(currentPadding) ? '15px' : `${currentPadding}px`;

    if (section.inline) {
        sectionEl.classList.add('inline-section');
    }
    if (section.rowGroup) {
        sectionEl.dataset.rowGroup = section.rowGroup;
    }
    if (section.columnRoot) {
        sectionEl.dataset.columnRoot = section.columnRoot;
    }

    const label = document.createElement('div');
    label.className = 'section-label';
    label.contentEditable = true;
    label.innerHTML = section.label;
    label.addEventListener('blur', (e) => updateSectionLabel(section.id, e.target.innerHTML));
    label.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.target.blur();
        }
    });

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.addEventListener('click', () => removeSection(section.id));

    const resizeHandleE = document.createElement('div');
    resizeHandleE.className = 'resize-handle resize-e';
    resizeHandleE.addEventListener('mousedown', (e) => startResize(e, section.id, 'e'));

    const resizeHandleS = document.createElement('div');
    resizeHandleS.className = 'resize-handle resize-s';
    resizeHandleS.addEventListener('mousedown', (e) => startResize(e, section.id, 's'));

    sectionEl.appendChild(label);
    sectionEl.appendChild(removeBtn);
    sectionEl.appendChild(resizeHandleE);
    sectionEl.appendChild(resizeHandleS);

    sectionEl.addEventListener('dragstart', handleDragStart);
    sectionEl.addEventListener('dragover', handleDragOver);
    sectionEl.addEventListener('drop', handleDrop);
    sectionEl.addEventListener('dragend', handleDragEnd);

    return sectionEl;
}

function renderCanvas() {
    canvas.innerHTML = '';

    const gapValue = `${getCanvasGap()}px`;
    const rowGroupContexts = new Map();

    sections.forEach(section => ensureColumnRoot(section));

    sections.forEach(section => {
        if (section.isRow || section.isContainer || section.isColumn || section.parentId || section.parentColumnId) {
            return;
        }
        if (section.rowGroup) {
            let context = rowGroupContexts.get(section.rowGroup);
            if (!context) {
                context = createRowGroupWrapper(section.rowGroup, gapValue);
                rowGroupContexts.set(section.rowGroup, context);
                canvas.appendChild(context.wrapper);
            }

            const column = ensureColumnWrapper(context, section);
            const sectionElement = createSectionElement(section);
            column.appendChild(sectionElement);
        } else {
            const sectionElement = createSectionElement(section);
            canvas.appendChild(sectionElement);
        }
    });

    updateEmptyState();

    if (screenSizeSelect && screenSizeSelect.value !== '100') {
        const selectedText = screenSizeSelect.options[screenSizeSelect.selectedIndex].text;
        const indicator = document.createElement('div');
        indicator.className = 'width-indicator';
        indicator.textContent = selectedText;
        canvas.appendChild(indicator);
    }
}

// Initialize
function init() {
    // Add event listeners to section buttons
    addButtons.forEach(button => {
        button.addEventListener('click', () => {
            const sectionType = button.dataset.section;
            if (sectionType) {
                addSection(sectionType);
            }
        });
    });

    // Custom section button
    addCustomBtn.addEventListener('click', addCustomSection);

    // Screen size selector
    screenSizeSelect.addEventListener('change', updateCanvasWidth);

    // Spacing controls
    paddingRange.addEventListener('input', updatePadding);
    gapRange.addEventListener('input', updateGap);

    // Export buttons
    exportBtn.addEventListener('click', exportAsImage);
    exportJsonBtn.addEventListener('click', exportAsJSON);
    clearBtn.addEventListener('click', clearCanvas);

    // Import JSON
    if (importJsonBtn && importJsonInput) {
        importJsonBtn.addEventListener('click', () => importJsonInput.click());
        importJsonInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (file) {
                importFromJSONFile(file);
                // Reset the input so selecting the same file again triggers change
                importJsonInput.value = '';
            }
        });
    }

        const appliedFromQuery = applyLayoutFromQueryParam();
        if (!appliedFromQuery) {
            loadFromStorage();
        }
    if (sectionBgColorInput) {
        sectionBgColorInput.addEventListener('input', (e) => {
            styleOptions.bgColor = e.target.value;
            applyStyleOptions(styleOptions);
            saveStyleToStorage();
        });
    }
    if (sectionBorderEnabledInput) {
        sectionBorderEnabledInput.addEventListener('change', (e) => {
            styleOptions.borderEnabled = e.target.checked;
            applyStyleOptions(styleOptions);
            saveStyleToStorage();
        });
    }
    if (sectionBorderColorInput) {
        sectionBorderColorInput.addEventListener('input', (e) => {
            styleOptions.borderColor = e.target.value;
            applyStyleOptions(styleOptions);
            saveStyleToStorage();
        });
    }
    if (sectionBorderWidthInput) {
        sectionBorderWidthInput.addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            styleOptions.borderWidth = Number.isNaN(val) ? 0 : val;
            if (sectionBorderWidthValue) sectionBorderWidthValue.textContent = String(styleOptions.borderWidth);
            applyStyleOptions(styleOptions);
            saveStyleToStorage();
        });
    }
    if (sectionBorderRadiusInput) {
        sectionBorderRadiusInput.addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            styleOptions.borderRadius = Number.isNaN(val) ? 0 : val;
            if (sectionBorderRadiusValue) sectionBorderRadiusValue.textContent = String(styleOptions.borderRadius);
            applyStyleOptions(styleOptions);
            saveStyleToStorage();
        });
    }
    if (sectionTextColorInput) {
        sectionTextColorInput.addEventListener('input', (e) => {
            styleOptions.textColor = e.target.value;
            applyStyleOptions(styleOptions);
            saveStyleToStorage();
        });
    }

    // Load from localStorage if available
    loadFromStorage();
    loadStyleFromStorage();
    
    // Set initial canvas width
    updateCanvasWidth();
}

// Add a new section to the canvas
function addSection(type) {
    const section = {
        id: Date.now(),
        type: type,
        label: `&lt;${type}&gt;`,
    height: 60,
    width: 300, // Default width for horizontal layout
    inline: false, // Whether section is inline (side-by-side)
    rowGroup: null, // Which row group this belongs to
    columnRoot: null // Which column stack this belongs to
    };

    sections.push(section);
    renderCanvas();
    saveToStorage();
}

// Add a custom section
function addCustomSection() {
    const sectionName = prompt('Enter custom section name:', 'My Section');
    if (!sectionName) return;

    const section = {
        id: Date.now(),
        type: 'custom',
        label: sectionName,
    height: 80,
    width: 300,
    inline: false,
    rowGroup: null,
    columnRoot: null
    };

    sections.push(section);
    renderCanvas();
    saveToStorage();
}

// Add a container
function addContainer() {
    const container = {
        id: Date.now(),
        type: 'container',
        label: 'Container',
        height: 200,
        width: 400,
        inline: true,
        isContainer: true,
        children: []
    };

    sections.push(container);
    renderContainer(container);
    updateEmptyState();
    saveToStorage();
}

// Add a row (horizontal layout container)
function addRow() {
    const row = {
        id: Date.now(),
        type: 'row',
        label: 'Row',
        height: 200,
        width: null,
        inline: false,
        isRow: true,
        columns: []
    };

    sections.push(row);
    renderRow(row);
    updateEmptyState();
    saveToStorage();
}

// Render a row (horizontal layout with columns)
function renderRow(row) {
    const rowEl = document.createElement('div');
    rowEl.className = 'wireframe-section row-section';
    rowEl.dataset.id = row.id;
    rowEl.draggable = true;

    if (row.height) {
        rowEl.style.height = row.height + 'px';
    }

    const label = document.createElement('div');
    label.className = 'row-label';
    label.contentEditable = true;
    label.innerHTML = row.label;
    label.addEventListener('blur', (e) => updateSectionLabel(row.id, e.target.innerHTML));
    label.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.target.blur();
        }
    });

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.addEventListener('click', () => removeSection(row.id));

    // Add column button
    const addColumnBtn = document.createElement('button');
    addColumnBtn.className = 'add-column-btn';
    addColumnBtn.innerHTML = '+ Column';
    addColumnBtn.addEventListener('click', () => addColumnToRow(row.id));

    // Create resize handles
    const resizeHandleS = document.createElement('div');
    resizeHandleS.className = 'resize-handle resize-s';
    resizeHandleS.addEventListener('mousedown', (e) => startResize(e, row.id, 's'));

    // Create row inner container
    const rowInner = document.createElement('div');
    rowInner.className = 'row-inner';
    rowInner.dataset.rowId = row.id;

    rowEl.appendChild(label);
    rowEl.appendChild(removeBtn);
    rowEl.appendChild(addColumnBtn);
    rowEl.appendChild(rowInner);
    rowEl.appendChild(resizeHandleS);

    // Drag events
    rowEl.addEventListener('dragstart', handleDragStart);
    rowEl.addEventListener('dragover', handleDragOver);
    rowEl.addEventListener('drop', handleDrop);
    rowEl.addEventListener('dragend', handleDragEnd);

    canvas.appendChild(rowEl);

    // Render existing columns
    if (row.columns && row.columns.length > 0) {
        row.columns.forEach(columnId => {
            const columnData = sections.find(s => s.id === columnId);
            if (columnData) {
                renderColumn(columnData, row.id);
            }
        });
    }
}

// Add a column to a row
function addColumnToRow(rowId) {
    const row = sections.find(s => s.id === rowId);
    if (!row || !row.isRow) return;

    const column = {
        id: Date.now(),
        type: 'column',
        label: 'Column',
        width: 300,
        isColumn: true,
        parentRowId: rowId,
        children: []
    };

    sections.push(column);
    
    if (!row.columns) {
        row.columns = [];
    }
    row.columns.push(column.id);

    renderColumn(column, rowId);
    saveToStorage();
}

// Render a column inside a row
function renderColumn(column, rowId) {
    const rowInner = document.querySelector(`[data-row-id="${rowId}"]`);
    if (!rowInner) return;

    const columnEl = document.createElement('div');
    columnEl.className = 'row-column';
    columnEl.dataset.id = column.id;
    columnEl.dataset.parentRowId = rowId;

    if (column.width) {
        columnEl.style.width = column.width + 'px';
    }

    const columnLabel = document.createElement('div');
    columnLabel.className = 'column-label';
    columnLabel.contentEditable = true;
    columnLabel.innerHTML = column.label;
    columnLabel.addEventListener('blur', (e) => updateSectionLabel(column.id, e.target.innerHTML));
    columnLabel.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.target.blur();
        }
    });

    const removeColumnBtn = document.createElement('button');
    removeColumnBtn.className = 'remove-btn';
    removeColumnBtn.innerHTML = '×';
    removeColumnBtn.addEventListener('click', () => removeColumn(column.id, rowId));

    // Resize handle for column width
    const resizeHandleE = document.createElement('div');
    resizeHandleE.className = 'resize-handle resize-e';
    resizeHandleE.addEventListener('mousedown', (e) => startColumnResize(e, column.id));

    // Inner area for column content
    const columnInner = document.createElement('div');
    columnInner.className = 'column-inner';
    columnInner.dataset.columnId = column.id;

    // Drop zone for sections
    columnInner.addEventListener('dragover', handleColumnDragOver);
    columnInner.addEventListener('drop', (e) => handleColumnDrop(e, column.id));
    columnInner.addEventListener('dragleave', handleContainerDragLeave);

    columnEl.appendChild(columnLabel);
    columnEl.appendChild(removeColumnBtn);
    columnEl.appendChild(columnInner);
    columnEl.appendChild(resizeHandleE);

    rowInner.appendChild(columnEl);

    // Render existing children
    if (column.children && column.children.length > 0) {
        column.children.forEach(childId => {
            const childSection = sections.find(s => s.id === childId);
            if (childSection) {
                renderColumnChild(childSection, column.id);
            }
        });
    }
}

// Render a section inside a column
function renderColumnChild(section, columnId) {
    const columnInner = document.querySelector(`[data-column-id="${columnId}"]`);
    if (!columnInner) return;

    const sectionEl = document.createElement('div');
    sectionEl.className = 'wireframe-section column-child-section';
    sectionEl.dataset.id = section.id;
    sectionEl.dataset.parentColumnId = columnId;
    sectionEl.draggable = true;

    if (section.height) {
        sectionEl.style.height = section.height + 'px';
    }

    const label = document.createElement('div');
    label.className = 'section-label';
    label.contentEditable = true;
    label.innerHTML = section.label;
    label.addEventListener('blur', (e) => updateSectionLabel(section.id, e.target.innerHTML));
    label.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.target.blur();
        }
    });

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.addEventListener('click', () => removeSection(section.id));

    const resizeHandleS = document.createElement('div');
    resizeHandleS.className = 'resize-handle resize-s';
    resizeHandleS.addEventListener('mousedown', (e) => startResize(e, section.id, 's'));

    sectionEl.appendChild(label);
    sectionEl.appendChild(removeBtn);
    sectionEl.appendChild(resizeHandleS);

    sectionEl.addEventListener('dragstart', handleDragStart);
    sectionEl.addEventListener('dragend', handleDragEnd);

    columnInner.appendChild(sectionEl);
}

// Handle column drag over
function handleColumnDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    if (draggedElement && !draggedElement.classList.contains('row-section') && !draggedElement.classList.contains('row-column')) {
        target.classList.add('container-drop-active');
    }
}

// Handle drop into column
function handleColumnDrop(e, columnId) {
    e.preventDefault();
    e.stopPropagation();
    
    const target = e.currentTarget;
    target.classList.remove('container-drop-active');
    
    if (!draggedElement || draggedElement.classList.contains('row-section') || draggedElement.classList.contains('row-column')) {
        return;
    }
    
    const draggedId = parseInt(draggedElement.dataset.id);
    const column = sections.find(s => s.id === columnId);
    
    if (!column || !column.isColumn) return;
    
    const draggedSection = sections.find(s => s.id === draggedId);
    if (!draggedSection) return;
    
    // Remove from any previous containers/columns
    sections.forEach(s => {
        if ((s.isContainer || s.isColumn) && s.children) {
            s.children = s.children.filter(childId => childId !== draggedId);
        }
    });
    
    // Add to column
    if (!column.children) {
        column.children = [];
    }
    if (!column.children.includes(draggedId)) {
        column.children.push(draggedId);
    }
    
    draggedElement.remove();
    renderColumnChild(draggedSection, columnId);
    
    saveToStorage();
}

// Remove a column
function removeColumn(columnId, rowId) {
    const row = sections.find(s => s.id === rowId);
    if (row && row.columns) {
        row.columns = row.columns.filter(id => id !== columnId);
    }
    
    sections = sections.filter(s => s.id !== columnId);
    
    const columnEl = document.querySelector(`[data-id="${columnId}"]`);
    if (columnEl) {
        columnEl.remove();
    }
    
    saveToStorage();
}

// Column resize
let resizingColumn = null;
let columnResizeData = null;

function startColumnResize(e, columnId) {
    e.preventDefault();
    e.stopPropagation();
    
    resizingColumn = document.querySelector(`[data-id="${columnId}"]`);
    
    columnResizeData = {
        columnId: columnId,
        startX: e.clientX,
        startWidth: resizingColumn.offsetWidth
    };
    
    document.addEventListener('mousemove', handleColumnResize);
    document.addEventListener('mouseup', stopColumnResize);
}

function handleColumnResize(e) {
    if (!resizingColumn || !columnResizeData) return;
    
    const deltaX = e.clientX - columnResizeData.startX;
    const newWidth = Math.max(150, columnResizeData.startWidth + deltaX);
    resizingColumn.style.width = newWidth + 'px';
}

function stopColumnResize(e) {
    if (!resizingColumn || !columnResizeData) return;
    
    document.removeEventListener('mousemove', handleColumnResize);
    document.removeEventListener('mouseup', stopColumnResize);
    
    const column = sections.find(s => s.id === columnResizeData.columnId);
    if (column) {
        column.width = resizingColumn.offsetWidth;
        saveToStorage();
    }
    
    resizingColumn = null;
    columnResizeData = null;
}

// Render a container element
function renderContainer(container) {
    const containerEl = document.createElement('div');
    containerEl.className = 'wireframe-section container-section';
    containerEl.dataset.id = container.id;
    containerEl.draggable = true;

    // Apply stored dimensions
    if (container.height) {
        containerEl.style.height = container.height + 'px';
    }
    if (container.width) {
        containerEl.style.width = container.width + 'px';
    }
    if (container.inline) {
        containerEl.classList.add('inline-section');
    }

    const label = document.createElement('div');
    label.className = 'container-label';
    label.contentEditable = true;
    label.innerHTML = container.label;
    label.addEventListener('blur', (e) => updateSectionLabel(container.id, e.target.innerHTML));
    label.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.target.blur();
        }
    });

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.addEventListener('click', () => removeSection(container.id));


    // Create resize handles
    const resizeHandleE = document.createElement('div');
    resizeHandleE.className = 'resize-handle resize-e';
    resizeHandleE.addEventListener('mousedown', (e) => startResize(e, container.id, 'e'));

    const resizeHandleS = document.createElement('div');
    resizeHandleS.className = 'resize-handle resize-s';
    resizeHandleS.addEventListener('mousedown', (e) => startResize(e, container.id, 's'));

    // Create inner container for child sections
    const innerContainer = document.createElement('div');
    innerContainer.className = 'container-inner';
    innerContainer.dataset.containerId = container.id;

    // Add drop zone styling
    innerContainer.addEventListener('dragover', handleContainerDragOver);
    innerContainer.addEventListener('drop', (e) => handleContainerDrop(e, container.id));
    innerContainer.addEventListener('dragleave', handleContainerDragLeave);

    containerEl.appendChild(label);
    containerEl.appendChild(removeBtn);
    containerEl.appendChild(innerContainer);
    containerEl.appendChild(resizeHandleE);
    containerEl.appendChild(resizeHandleS);

    // Drag events
    containerEl.addEventListener('dragstart', handleDragStart);
    containerEl.addEventListener('dragover', handleDragOver);
    containerEl.addEventListener('drop', handleDrop);
    containerEl.addEventListener('dragend', handleDragEnd);

    canvas.appendChild(containerEl);

    // Render any existing children
    if (container.children && container.children.length > 0) {
        container.children.forEach(childId => {
            const childSection = sections.find(s => s.id === childId);
            if (childSection) {
                renderChildSection(childSection, container.id);
            }
        });
    }
}

// Render a child section inside a container
function renderChildSection(section, containerId) {
    const containerInner = document.querySelector(`[data-container-id="${containerId}"]`);
    if (!containerInner) return;

    const sectionEl = document.createElement('div');
    sectionEl.className = 'wireframe-section child-section';
    sectionEl.dataset.id = section.id;
    sectionEl.dataset.parentId = containerId;
    sectionEl.draggable = true;

    if (section.height) {
        sectionEl.style.height = section.height + 'px';
    }
    if (section.width) {
        sectionEl.style.width = section.width + 'px';
    }
    if (section.inline) {
        sectionEl.classList.add('inline-child');
    }

    const label = document.createElement('div');
    label.className = 'section-label';
    label.contentEditable = true;
    label.innerHTML = section.label;
    label.addEventListener('blur', (e) => updateSectionLabel(section.id, e.target.innerHTML));
    label.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.target.blur();
        }
    });

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.addEventListener('click', () => removeSection(section.id));

    // Add toggle inline button for child sections

    // Add resize handles
    const resizeHandleE = document.createElement('div');
    resizeHandleE.className = 'resize-handle resize-e';
    resizeHandleE.addEventListener('mousedown', (e) => startResize(e, section.id, 'e'));

    const resizeHandleS = document.createElement('div');
    resizeHandleS.className = 'resize-handle resize-s';
    resizeHandleS.addEventListener('mousedown', (e) => startResize(e, section.id, 's'));

    sectionEl.appendChild(label);
    sectionEl.appendChild(removeBtn);
    sectionEl.appendChild(resizeHandleE);
    sectionEl.appendChild(resizeHandleS);

    // Drag events
    sectionEl.addEventListener('dragstart', handleDragStart);
    sectionEl.addEventListener('dragend', handleDragEnd);

    containerInner.appendChild(sectionEl);
}

// Toggle inline mode for child sections
// Child inline toggle removed

// Handle drag over container
function handleContainerDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    if (draggedElement && !draggedElement.classList.contains('container-section')) {
        target.classList.add('container-drop-active');
    }
}

// Handle drag leave container
function handleContainerDragLeave(e) {
    e.currentTarget.classList.remove('container-drop-active');
}

// Handle drop into container
function handleContainerDrop(e, containerId) {
    e.preventDefault();
    e.stopPropagation();
    
    const target = e.currentTarget;
    target.classList.remove('container-drop-active');
    
    if (!draggedElement || draggedElement.classList.contains('container-section')) {
        return; // Don't allow containers inside containers
    }
    
    const draggedId = parseInt(draggedElement.dataset.id);
    const container = sections.find(s => s.id === containerId);
    
    if (!container || !container.isContainer) return;
    
    // Remove from main sections or from previous container
    const draggedSection = sections.find(s => s.id === draggedId);
    if (!draggedSection) return;
    
    // Check if it was in another container
    sections.forEach(s => {
        if (s.isContainer && s.children) {
            s.children = s.children.filter(childId => childId !== draggedId);
        }
    });
    
    // Add to new container
    if (!container.children) {
        container.children = [];
    }
    if (!container.children.includes(draggedId)) {
        container.children.push(draggedId);
    }
    
    // Remove from DOM and re-render inside container
    draggedElement.remove();
    renderChildSection(draggedSection, containerId);
    
    saveToStorage();
}

// Render a section element
function renderSection(section, parent = canvas) {
    const sectionElement = createSectionElement(section);
    parent.appendChild(sectionElement);
    return sectionElement;
}

// Update section label
function updateSectionLabel(id, newLabel) {
    const section = sections.find(s => s.id === id);
    if (section) {
        section.label = newLabel;
        saveToStorage();
    }
}

// Toggle inline mode
// Inline toggle removed; inline state is derived from row-group structure

// Remove a section
function removeSection(id) {
    const section = sections.find(s => s.id === id);
    const previousGroup = section ? section.rowGroup : null;
    sections = sections.filter(s => s.id !== id);
    if (previousGroup) {
        syncRowGroupHeights(previousGroup);
        reconcileRowGroupInlineStates(previousGroup);
    }
    renderCanvas();
    saveToStorage();
}

// Clear all sections
function clearCanvas() {
    const message = sections.length > 0
        ? 'Are you sure you want to clear all sections and styles?'
        : 'Clear styles? (No sections present)';
    if (confirm(message)) {
        // Clear sections
        sections = [];
        renderCanvas();
        saveToStorage();

        // Reset style options
        resetStyleOptions();

        // Clear layout query parameter from URL
        try {
            const url = new URL(window.location.href);
            let changed = false;
            if (url.searchParams.has('layout')) {
                url.searchParams.delete('layout');
                changed = true;
            }
            if (url.searchParams.has('l')) {
                url.searchParams.delete('l');
                changed = true;
            }
            if (changed) {
                window.history.replaceState({}, '', url.toString());
            }
        } catch (e) {
            console.warn('Failed to clear layout query parameter:', e);
        }
    }
}

// Drag and drop handlers
function handleDragStart(e) {
    draggedElement = e.target;
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    e.dataTransfer.dropEffect = 'move';
    
    const target = e.target.closest('.wireframe-section');
    if (target && target !== draggedElement) {
        // Determine drop position based on mouse position
        const rect = target.getBoundingClientRect();
        const mouseX = e.clientX;
        const mouseY = e.clientY;
        
        // Calculate relative position within target
        const relativeY = (mouseY - rect.top) / rect.height;
        const relativeX = (mouseX - rect.left) / rect.width;
        
        // Remove all position indicators
        target.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-left', 'drag-over-right');
        
        // Determine if we're hovering on the sides (for inline placement)
        if (relativeX < 0.2) {
            target.classList.add('drag-over-left');
        } else if (relativeX > 0.8) {
            target.classList.add('drag-over-right');
        } else if (relativeY < 0.5) {
            target.classList.add('drag-over-top');
        } else {
            target.classList.add('drag-over-bottom');
        }
    }
    return false;
}

function handleDrop(e) {
    if (e.stopPropagation) {
        e.stopPropagation();
    }

    const target = e.target.closest('.wireframe-section');
    if (target && draggedElement && target !== draggedElement) {
        const rect = target.getBoundingClientRect();
        const mouseX = e.clientX;
        const mouseY = e.clientY;
        
        const relativeY = (mouseY - rect.top) / rect.height;
        const relativeX = (mouseX - rect.left) / rect.width;
        
    const draggedId = parseInt(draggedElement.dataset.id, 10);
    const targetId = parseInt(target.dataset.id, 10);
    const draggedIndex = sections.findIndex(section => section.id === draggedId);
    const targetIndex = sections.findIndex(section => section.id === targetId);
    const draggedData = sections[draggedIndex];
    const targetData = sections[targetIndex];
        if (!draggedData || !targetData) {
            return false;
        }
        const draggedRoot = getColumnRootId(draggedData);
        const targetRoot = getColumnRootId(targetData);
        
        // Determine drop position
        if (relativeX < 0.2) {
            // Drop to the left: assign both to same row group (auto-inline based on columns)
            const groupId = targetData.rowGroup || `group-${Date.now()}`;
            setRowGroupForColumn(targetRoot, groupId);
            setRowGroupForColumn(draggedRoot, groupId);
            reconcileRowGroupInlineStates(groupId);
            
            // Update sections array
            sections.splice(draggedIndex, 1);
            const newIndex = draggedIndex < targetIndex ? targetIndex - 1 : targetIndex;
            sections.splice(newIndex, 0, draggedData);
            
            // Sync heights for this row group
            syncRowGroupHeights(groupId);
            
        } else if (relativeX > 0.8) {
            // Drop to the right: assign both to same row group (auto-inline based on columns)
            const groupId = targetData.rowGroup || `group-${Date.now()}`;
            setRowGroupForColumn(targetRoot, groupId);
            setRowGroupForColumn(draggedRoot, groupId);
            reconcileRowGroupInlineStates(groupId);
            
            // Update sections array
            sections.splice(draggedIndex, 1);
            const newIndex = draggedIndex < targetIndex ? targetIndex : targetIndex + 1;
            sections.splice(newIndex, 0, draggedData);
            
            // Sync heights for this row group
            syncRowGroupHeights(groupId);
            
        } else if (relativeY < 0.5) {
            // Drop above (normal vertical placement - remove from any row group)
            const targetGroup = targetData.rowGroup || null;
            const previousGroup = draggedData.rowGroup;
            setColumnRoot(draggedData, targetRoot);
            if (targetGroup) {
                setRowGroupForColumn(targetRoot, targetGroup);
                reconcileRowGroupInlineStates(targetGroup);
            } else {
                setRowGroupForColumn(targetRoot, null);
                setColumnInlineState(targetRoot, false);
            }
            
            // Update sections array
            sections.splice(draggedIndex, 1);
            const newIndex = draggedIndex < targetIndex ? targetIndex - 1 : targetIndex;
            sections.splice(newIndex, 0, draggedData);
            
            if (targetGroup) {
                syncRowGroupHeights(targetGroup);
            }
            if (previousGroup && previousGroup !== targetGroup) {
                syncRowGroupHeights(previousGroup);
            }
        } else {
            // Drop below (normal vertical placement - remove from any row group)
            const targetGroup = targetData.rowGroup || null;
            const previousGroup = draggedData.rowGroup;
            setColumnRoot(draggedData, targetRoot);
            if (targetGroup) {
                setRowGroupForColumn(targetRoot, targetGroup);
                reconcileRowGroupInlineStates(targetGroup);
            } else {
                setRowGroupForColumn(targetRoot, null);
                setColumnInlineState(targetRoot, false);
            }
            
            // Update sections array
            sections.splice(draggedIndex, 1);
            const newIndex = draggedIndex < targetIndex ? targetIndex : targetIndex + 1;
            sections.splice(newIndex, 0, draggedData);
            
            if (targetGroup) {
                syncRowGroupHeights(targetGroup);
            }
            if (previousGroup && previousGroup !== targetGroup) {
                syncRowGroupHeights(previousGroup);
            }
        }
        
        renderCanvas();
        saveToStorage();
    }

    // Clean up all drag indicators
    document.querySelectorAll('.wireframe-section').forEach(el => {
        el.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-left', 'drag-over-right');
    });
    
    return false;
}

function handleDragEnd(e) {
    e.target.classList.remove('dragging');
    document.querySelectorAll('.wireframe-section').forEach(el => {
        el.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-left', 'drag-over-right');
    });
}

// Helper function to make a section inline
function makeInline(sectionData) {
    const rootId = getColumnRootId(sectionData);
    setColumnInlineState(rootId, true);
}

// Sync heights for all sections in the same row group
function syncRowGroupHeights(groupId) {
    if (!groupId) return;
    
    const groupSections = sections.filter(s => s.rowGroup === groupId);
    if (groupSections.length === 0) return;

    const canvasGap = getCanvasGap();
    const columnMeta = new Map();

    groupSections.forEach(section => {
        const rootId = getColumnRootId(section);
        const meta = columnMeta.get(rootId) || { sections: [], baseSum: 0, spacing: 0, totalSpace: 0 };
        const height = section.height || 60;
        meta.sections.push(section);
        meta.baseSum += height;
        columnMeta.set(rootId, meta);
    });

    columnMeta.forEach(meta => {
        const spacing = canvasGap * Math.max(0, meta.sections.length - 1);
        meta.spacing = spacing;
        meta.totalSpace = meta.baseSum + spacing;
    });

    const maxSpace = Math.max(...Array.from(columnMeta.values()).map(meta => meta.totalSpace));

    columnMeta.forEach((meta, rootId) => {
        const orderedSections = getColumnSectionsInDomOrder(rootId).filter(section => meta.sections.includes(section));
        if (orderedSections.length === 0) {
            return;
        }

        const targetSum = maxSpace - meta.spacing;
        const diff = targetSum - meta.baseSum;

        orderedSections.forEach((section, index) => {
            const baseHeight = section.height || 60;
            let newHeight = baseHeight;
            if (index === orderedSections.length - 1) {
                newHeight = Math.max(30, baseHeight + diff);
            }
            section.height = newHeight;
            const element = document.querySelector(`[data-id="${section.id}"]`);
            if (element) {
                element.style.height = newHeight + 'px';
            }
        });
    });
}

// Update canvas width based on screen size selection
function updateCanvasWidth() {
    const selectedWidth = screenSizeSelect.value;
    const selectedText = screenSizeSelect.options[screenSizeSelect.selectedIndex].text;
    
    // Remove existing width indicator
    const existingIndicator = canvas.querySelector('.width-indicator');
    if (existingIndicator) {
        existingIndicator.remove();
    }
    
    if (selectedWidth === '100') {
        canvas.style.width = '100%';
        canvas.style.maxWidth = '100%';
        renderCanvas();
    } else {
        canvas.style.width = selectedWidth + 'px';
        canvas.style.maxWidth = selectedWidth + 'px';
        
        // Adjust sections to fit within new canvas width
        adjustSectionsToCanvasWidth(parseInt(selectedWidth));
    }
}

// Update section padding
function updatePadding() {
    const padding = paddingRange.value;
    paddingValue.textContent = padding;
    renderCanvas();
}

// Update gap between sections
function updateGap() {
    const gap = gapRange.value;
    gapValue.textContent = gap;
    canvas.style.gap = gap + 'px';
    renderCanvas();
}

// Adjust all sections to fit within the canvas width
function adjustSectionsToCanvasWidth(canvasWidth) {
    const maxSectionWidth = canvasWidth - 40; // Account for padding
    
    sections.forEach(section => {
        const element = document.querySelector(`[data-id="${section.id}"]`);
        if (!element) return;
        
        // For inline sections, ensure they don't exceed canvas width
        if (section.inline && section.width > maxSectionWidth) {
            section.width = maxSectionWidth;
            element.style.width = maxSectionWidth + 'px';
        }
        
        // For full-width sections, they will automatically adjust via CSS
        // but we ensure any explicitly set widths don't exceed the limit
        if (!section.inline && section.width && section.width > maxSectionWidth) {
            section.width = null; // Reset to full width
            element.style.width = '100%';
        }
    });
    
    renderCanvas();
    saveToStorage();
}

// Resize functionality
function startResize(e, sectionId, direction) {
    e.preventDefault();
    e.stopPropagation();
    
    resizingElement = document.querySelector(`[data-id="${sectionId}"]`);
    resizingElement.draggable = false; // Disable dragging while resizing
    
    resizeData = {
        sectionId: sectionId,
        direction: direction,
        startY: e.clientY,
        startHeight: resizingElement.offsetHeight,
        startX: e.clientX,
        startWidth: resizingElement.offsetWidth
    };
    
    document.addEventListener('mousemove', handleResize);
    document.addEventListener('mouseup', stopResize);
    
    resizingElement.classList.add('resizing');
}

function handleResize(e) {
    if (!resizingElement || !resizeData) return;
    
    const direction = resizeData.direction;
    
    // Check if this is a child section in a container
    const isChildSection = resizingElement.classList.contains('child-section');
    let maxWidth;
    
    if (isChildSection) {
        // For child sections, constrain to container width
        const containerInner = resizingElement.closest('.container-inner');
        if (containerInner) {
            const containerRect = containerInner.getBoundingClientRect();
            const elementRect = resizingElement.getBoundingClientRect();
            const containerPadding = 10;
            const canvasRightEdge = containerRect.right - containerPadding;
            const elementLeftEdge = elementRect.left;
            maxWidth = canvasRightEdge - elementLeftEdge;
        }
    } else {
        // For regular sections, constrain to canvas width
        const canvasRect = canvas.getBoundingClientRect();
        const elementRect = resizingElement.getBoundingClientRect();
        const canvasPadding = 20;
        const canvasRightEdge = canvasRect.right - canvasPadding;
        const elementLeftEdge = elementRect.left;
        const rightBoundWidth = canvasRightEdge - elementLeftEdge;

        // Additionally, if this section is part of a row group with multiple columns,
        // ensure the resized column cannot cause the total to exceed the canvas.
        const section = sections.find(s => s.id === resizeData.sectionId);
        const canvasInnerWidth = canvas.clientWidth - (canvasPadding * 2);
        let groupBoundWidth = rightBoundWidth;
        if (section && section.rowGroup) {
            const groupSections = sections.filter(s => s.rowGroup === section.rowGroup);
            const roots = Array.from(new Set(groupSections.map(s => getColumnRootId(s))));
            const gapPx = getCanvasGap();
            const otherWidths = roots
                .filter(rootId => rootId !== getColumnRootId(section))
                .map(rootId => {
                    const colSections = sections.filter(s => getColumnRootId(s) === rootId);
                    const candidate = colSections.find(s => s.inline && s.width) || colSections[0];
                    const width = (candidate && candidate.width) ? candidate.width : 300;
                    return width;
                })
                .reduce((sum, w) => sum + w, 0);
            const totalGaps = gapPx * Math.max(0, roots.length - 1);
            const availableForThis = canvasInnerWidth - otherWidths - totalGaps;
            groupBoundWidth = Math.max(100, availableForThis);
        }

        maxWidth = Math.min(rightBoundWidth, groupBoundWidth);
    }
    
    // Handle vertical resize (south) - no max height constraint, canvas will expand
    if (direction === 's' || direction === 'se') {
        const deltaY = e.clientY - resizeData.startY;
        const newHeight = Math.max(30, resizeData.startHeight + deltaY);
        resizingElement.style.height = newHeight + 'px';
    }
    
    // Handle horizontal resize (east)
    if (direction === 'e' || direction === 'se') {
        const deltaX = e.clientX - resizeData.startX;
        const newWidth = Math.max(100, Math.min(maxWidth, resizeData.startWidth + deltaX));
        resizingElement.style.width = newWidth + 'px';
    }
}

function stopResize(e) {
    if (!resizingElement || !resizeData) return;
    
    document.removeEventListener('mousemove', handleResize);
    document.removeEventListener('mouseup', stopResize);
    
    // Update section data
    const section = sections.find(s => s.id === resizeData.sectionId);
    if (section) {
        section.height = resizingElement.offsetHeight;
        section.width = resizingElement.offsetWidth;

        if (section.inline) {
            const rootId = getColumnRootId(section);
            const columnSections = getColumnSectionsByRoot(rootId);
            columnSections.forEach(colSection => {
                if (colSection.id === section.id) {
                    return;
                }
                colSection.width = section.width;
                const colElement = document.querySelector(`[data-id="${colSection.id}"]`);
                if (colElement) {
                    colElement.style.width = section.width + 'px';
                }
            });
        }
        
        // If this section is part of a row group, sync heights
        if (section.rowGroup) {
            syncRowGroupHeights(section.rowGroup);
        }
        
        renderCanvas();
        saveToStorage();
    }
    
    resizingElement.classList.remove('resizing');
    resizingElement.draggable = true; // Re-enable dragging
    resizingElement = null;
    resizeData = null;
}

// Update empty state visibility
function updateEmptyState() {
    const existingEmptyState = canvas.querySelector('.empty-state');
    const hasRenderedSections = canvas.querySelector('.wireframe-section') !== null;
    
    if (!hasRenderedSections && !existingEmptyState) {
        const emptyState = document.createElement('div');
        emptyState.className = 'empty-state';
        emptyState.innerHTML = '<p>👈 Click the buttons on the left to add sections to your wireframe</p>';
        canvas.appendChild(emptyState);
    } else if (hasRenderedSections && existingEmptyState) {
        existingEmptyState.remove();
    }
}

// Export as image using html2canvas
async function exportAsImage() {
    if (sections.length === 0) {
        alert('Add some sections before exporting!');
        return;
    }

    try {
        // Temporarily hide remove buttons for clean export
        const removeButtons = canvas.querySelectorAll('.remove-btn');
        removeButtons.forEach(btn => btn.style.display = 'none');

        // Enable export mode styling to remove hover/drag overlays
        canvas.classList.add('exporting');

        const canvasElement = await html2canvas(canvas, {
            backgroundColor: '#ffffff',
            scale: 2
        });

        // Restore remove buttons and export mode
        removeButtons.forEach(btn => btn.style.display = 'flex');
        canvas.classList.remove('exporting');

        // Download the image
        const link = document.createElement('a');
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        link.download = `wireframe_${timestamp}.png`;
        link.href = canvasElement.toDataURL();
        link.click();
    } catch (error) {
        console.error('Export failed:', error);
        alert('Failed to export image. Please try again.');
    }
}

// Export as JSON
function exportAsJSON() {
    if (sections.length === 0) {
        alert('Add some sections before exporting!');
        return;
    }

    const data = {
        version: '1.0',
        created: new Date().toISOString(),
        sections: sections
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    link.download = `wireframe_${timestamp}.json`;
    link.href = URL.createObjectURL(blob);
    link.click();
}
// Create a compact sections array for sharing (minified keys and only essential fields)
function compactSectionsForShare() {
    return sections.map(s => {
        const o = {
            i: s.id,
            t: s.type,
            l: s.label,
            h: s.height
        };
        if (s.width != null) o.w = s.width;
        if (s.inline) o.n = true; // inline
        if (s.rowGroup) o.r = s.rowGroup;
        if (s.columnRoot) o.c = s.columnRoot;
        return o;
    });
}

// Build share URL with encoded layout JSON (choose shortest encoding)
function buildShareUrl() {
    const payload = { v: 1, s: compactSectionsForShare() };
    const json = JSON.stringify(payload);

    const candidates = [];
    try {
        candidates.push({ kind: 'lz', value: LZString.compressToEncodedURIComponent(json) });
    } catch (e) {}
    try {
        candidates.push({ kind: 'b64', value: encodeJsonToBase64Url(json) });
    } catch (e) {}
    candidates.push({ kind: 'uri', value: encodeURIComponent(json) });

    const best = candidates.reduce((min, cur) => (min && min.value.length <= cur.value.length) ? min : cur, null);
    const encoded = best ? best.value : encodeURIComponent(json);

    const url = new URL(window.location.href);
    // Prefer shorter param name 'l'; keep backward compatibility when reading
    url.searchParams.set('l', encoded);
    return url.toString();
}

// Share button handler: copy URL to clipboard and update address bar
if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
        try {
            const url = buildShareUrl();
            // Update address bar without reload
            window.history.replaceState({}, '', url);
            // Copy to clipboard if available
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(url);
                alert('Share link copied to clipboard!');
            } else {
                // Fallback: show in prompt
                prompt('Copy this share link:', url);
            }
        } catch (err) {
            console.error('Failed to create share link:', err);
            alert('Failed to create share link.');
        }
    });
}

// Apply layout from ?layout= query parameter (encoded JSON)
function applyLayoutFromQueryParam() {
    try {
        const url = new URL(window.location.href);
        const encoded = url.searchParams.get('l') || url.searchParams.get('layout');
        if (!encoded) return false;
        // Try compressed first, then base64url, then URI-decoding
        let json = null;
        try {
            json = LZString.decompressFromEncodedURIComponent(encoded);
        } catch (e) {
            json = null;
        }
        if (json === null || typeof json !== 'string') {
            try {
                json = decodeJsonFromBase64Url(encoded);
            } catch (e) {
                json = decodeURIComponent(encoded);
            }
        }
        let data = JSON.parse(json);
        let importedSections = [];
        if (Array.isArray(data)) {
            importedSections = data;
        } else if (data && Array.isArray(data.sections)) {
            importedSections = data.sections;
        } else if (data && Array.isArray(data.s)) {
            // Expand compact form
            importedSections = data.s.map(o => ({
                id: o.i,
                type: o.t,
                label: o.l,
                height: o.h,
                width: o.w,
                inline: !!o.n,
                rowGroup: o.r || null,
                columnRoot: o.c || null
            }));
        } else {
            console.warn('Invalid layout param format');
            return false;
        }
        // Normalize sections similar to file import
        importedSections = importedSections.filter(section => !section.isRow && !section.isContainer && !section.isColumn && !section.parentId && !section.parentColumnId);
        importedSections.forEach(section => {
            if (!section.id) {
                section.id = Date.now() + Math.floor(Math.random() * 100000);
            }
            ensureColumnRoot(section);
        });
        sections = importedSections;
        const activeRowGroups = new Set();
        sections.forEach(section => {
            if (section.rowGroup) activeRowGroups.add(section.rowGroup);
        });
        activeRowGroups.forEach(groupId => {
            reconcileRowGroupInlineStates(groupId);
            syncRowGroupHeights(groupId);
        });
        renderCanvas();
        saveToStorage();
        return true;
    } catch (err) {
        console.error('Failed to apply layout from query:', err);
        return false;
    }
}

// Helpers: base64url encode/decode for shorter layout param
function encodeJsonToBase64Url(json) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);
    // Make URL-safe and strip padding
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeJsonFromBase64Url(base64url) {
    let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
    // Restore padding
    const pad = base64.length % 4;
    if (pad === 2) base64 += '==';
    else if (pad === 3) base64 += '=';
    else if (pad !== 0) throw new Error('Invalid base64url');
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    const decoder = new TextDecoder();
    return decoder.decode(bytes);
}

// Lightweight LZ-String embed (compressToEncodedURIComponent / decompressFromEncodedURIComponent)
// Source: https://github.com/pieroxy/lz-string (MIT License)
// Minified subset for URI-safe functions
var LZString=function(){function o(o,r){if(!t[o]){t[o]={};for(var n=0;n<o.length;n++)t[o][o.charAt(n)]=n}return t[o][r]}var r=String.fromCharCode,n={compressToEncodedURIComponent:function(t){return null==t?"":n._compress(t,6,function(o){return e(o+32)}).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")},decompressFromEncodedURIComponent:function(t){return null==t?"":""==t?null:(t=t.replace(/\-/g,"+").replace(/_/g,"/"),n._decompress(t.length,32,function(e){return i(t,e)}))},_compress:function(t,e,i){if(null==t)return"";var s,a,c,h={},u={},p="",f="",l="",d=2,m=3,v=2,g=[];for(c=0;c<t.length;c+=1){if(p=t.charAt(c),Object.prototype.hasOwnProperty.call(h,p)||(h[p]=m++,u[p]=!0),f=l+p,Object.prototype.hasOwnProperty.call(h,f))l=f;else{if(Object.prototype.hasOwnProperty.call(u,l)){if(l.charCodeAt(0)<256){for(s=0;s<v;s++)g.push(r(d)),d=0;for(a=l.charCodeAt(0),s=0;s<8;s++)g.push(r(a&1)),a>>=1}else{for(a=1,s=0;s<v;s++)g.push(r(d)),d=0;for(s=0;s<16;s++)g.push(r(a&1)),a>>=1}d++,u[l]=!1}else{for(a=h[l],s=0;s<v;s++)g.push(r(d)),d=0;for(s=0;s<Math.log(a)/Math.log(2);s++)g.push(r(a&1)),a>>=1}d++,h[f]=m++,l=String(p)}if(0==--e){for(s=0;s<Math.log(d)/Math.log(2);s++)g.push(r(d&1)),d>>=1;e=Math.pow(2,g.length),v++} }if(""!==l){if(Object.prototype.hasOwnProperty.call(u,l)){if(l.charCodeAt(0)<256){for(s=0;s<v;s++)g.push(r(d)),d=0;for(a=l.charCodeAt(0),s=0;s<8;s++)g.push(r(a&1)),a>>=1}else{for(a=1,s=0;s<v;s++)g.push(r(d)),d=0;for(s=0;s<16;s++)g.push(r(a&1)),a>>=1}d++,u[l]=!1}else{for(a=h[l],s=0;s<v;s++)g.push(r(d)),d=0;for(s=0;s<Math.log(a)/Math.log(2);s++)g.push(r(a&1)),a>>=1}d++}for(a=2,s=0;s<v;s++)g.push(r(d)),d=0;for(s=0;s<Math.log(a)/Math.log(2);s++)g.push(r(a&1)),a>>=1;return g.join("")},_decompress:function(t,e,i){var s,a,c,h,u,p,f,l,d,m,v,g,y,w,A,S,b,x,E=[],C=4,k=4,L=3,T=[],U=0;for(a=0;a<3;a+=1)T[a]=a;for(h=0,m=Math.pow(2,e),v=1;v!=m;v*=2){y=i(U++),g+=y?1:0}switch(s=o("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=",g),s){default:return null;case 0:g=0;for(u=0;u<8;u+=1){y=i(U++),g|=(y?1:0)<<u}f=r(g);break;case 1:g=0;for(u=0;u<16;u+=1){y=i(U++),g|=(y?1:0)<<u}f=r(g);break;case 2:return""}for(T[3]=f,l=f,p=[],w=void 0;!1!==w;) {if(U>t)return"";for(g=0,u=0;u<L;u+=1){y=i(U++),g|=(y?1:0)<<u}switch(A=g){case 0:g=0;for(u=0;u<8;u+=1){y=i(U++),g|=(y?1:0)<<u}x=r(g);T[k++]=x;A=k-1;break;case 1:g=0;for(u=0;u<16;u+=1){y=i(U++),g|=(y?1:0)<<u}x=r(g);T[k++]=x;A=k-1;break;case 2:return p.join("")}S=T[A]?T[A]:l+x.charAt(0),p.push(S),x=S,0==C?(C=Math.pow(2,L),L++):(C--),T[k++]=l+x.charAt(0),l=x}return p.join("")}};var t={};function e(o){return String.fromCharCode(o)}function i(o,r){return o.charCodeAt(r)-32}return n}();

// Import from JSON file
function importFromJSONFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const text = reader.result;
            const data = JSON.parse(text);
            let importedSections = [];

            if (Array.isArray(data)) {
                importedSections = data;
            } else if (data && Array.isArray(data.sections)) {
                importedSections = data.sections;
            } else {
                alert('Invalid JSON format: expected an array or an object with a "sections" array.');
                return;
            }

            // Filter out non-section artifacts and normalize
            importedSections = importedSections.filter(section => !section.isRow && !section.isContainer && !section.isColumn && !section.parentId && !section.parentColumnId);

            // Ensure IDs and defaults exist
            importedSections.forEach(section => {
                // Some exports may not include width/inline; preserve if present else leave as-is
                if (!section.id) {
                    section.id = Date.now() + Math.floor(Math.random() * 100000);
                }
                // Ensure columnRoot present
                ensureColumnRoot(section);
            });

            // Assign and reconcile
            sections = importedSections;
            const activeRowGroups = new Set();
            sections.forEach(section => {
                if (section.rowGroup) {
                    activeRowGroups.add(section.rowGroup);
                }
            });
            activeRowGroups.forEach(groupId => {
                reconcileRowGroupInlineStates(groupId);
                syncRowGroupHeights(groupId);
            });

            renderCanvas();
            saveToStorage();
            alert('Layout imported successfully.');
        } catch (err) {
            console.error('Failed to import JSON:', err);
            alert('Failed to import JSON. Please check the file format.');
        }
    };
    reader.onerror = () => {
        alert('Could not read the selected file.');
    };
    reader.readAsText(file);
}

// Save to localStorage
function saveToStorage() {
    localStorage.setItem('wireframe-sections', JSON.stringify(sections));
}

// Load from localStorage
function loadFromStorage() {
    const saved = localStorage.getItem('wireframe-sections');
    if (saved) {
        try {
            sections = JSON.parse(saved).filter(section => !section.isRow && !section.isContainer && !section.isColumn && !section.parentId && !section.parentColumnId);
            const activeRowGroups = new Set();
            sections.forEach(section => {
                ensureColumnRoot(section);
                if (section.rowGroup) {
                    activeRowGroups.add(section.rowGroup);
                }
            });
            activeRowGroups.forEach(groupId => {
                reconcileRowGroupInlineStates(groupId);
                syncRowGroupHeights(groupId);
            });
            renderCanvas();
        } catch (error) {
            console.error('Failed to load saved data:', error);
        }
    }
}

// Initialize the app
init();
