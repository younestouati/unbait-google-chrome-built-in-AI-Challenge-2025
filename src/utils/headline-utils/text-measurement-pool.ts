import { FontStyles } from "../types/font-styles";

/**
 * Pool of reusable DOM elements for text measurement operations.
 * 
 * This class manages a pool of temporary DOM elements to avoid the performance
 * overhead of repeatedly creating and destroying elements during text fitting
 * calculations. Essential for seamless headline integration on tabloid websites
 * where complex layout calculations may process dozens of text variations.
 */
export class TextMeasurementPool {
    private normalDivPool: HTMLDivElement[] = [];
    private fixedWidthDivPool: HTMLDivElement[] = [];
    private inUseNormalDivs = new Set<HTMLDivElement>();
    private inUseFixedWidthDivs = new Set<HTMLDivElement>();

    /**
     * Get a reusable DOM element configured for normal text measurement
     * (equivalent to createTemporaryDiv)
     */
    getNormalDiv(fontStyles: FontStyles, fontSize: number): HTMLDivElement {
        let tempDiv = this.normalDivPool.pop();
        
        if (!tempDiv) {
            tempDiv = this.createNormalDiv();
        }

        // Configure the element
        this.applyFontStyles(tempDiv, fontStyles, fontSize);
        tempDiv.style.whiteSpace = 'nowrap';

        this.inUseNormalDivs.add(tempDiv);
        return tempDiv;
    }

    /**
     * Get a reusable DOM element configured for fixed-width text measurement
     * (equivalent to createTemporaryDivFixedWidth)
     */
    getFixedWidthDiv(fontStyles: FontStyles, fontSize: number, width: number): HTMLDivElement {
        let tempDiv = this.fixedWidthDivPool.pop();
        
        if (!tempDiv) {
            tempDiv = this.createFixedWidthDiv();
        }

        // Configure the element
        this.applyFontStyles(tempDiv, fontStyles, fontSize);
        tempDiv.style.whiteSpace = 'normal';
        tempDiv.style.width = `${width}px`;
        tempDiv.style.maxWidth = `${width}px`;

        this.inUseFixedWidthDivs.add(tempDiv);
        return tempDiv;
    }

    /**
     * Return a normal div to the pool for reuse
     */
    releaseNormalDiv(tempDiv: HTMLDivElement): void {
        if (this.inUseNormalDivs.has(tempDiv)) {
            this.inUseNormalDivs.delete(tempDiv);
            this.clearDivContent(tempDiv);
            this.normalDivPool.push(tempDiv);
        }
    }

    /**
     * Return a fixed-width div to the pool for reuse
     */
    releaseFixedWidthDiv(tempDiv: HTMLDivElement): void {
        if (this.inUseFixedWidthDivs.has(tempDiv)) {
            this.inUseFixedWidthDivs.delete(tempDiv);
            this.clearDivContent(tempDiv);
            this.fixedWidthDivPool.push(tempDiv);
        }
    }

    /**
     * Measure text width using a pooled element
     */
    measureTextWidth(tempDiv: HTMLDivElement, text: string): number {
        tempDiv.textContent = text;
        return tempDiv.clientWidth;
    }

    /**
     * Measure text height using a pooled element
     */
    measureTextHeight(tempDiv: HTMLDivElement, text: string): number {
        tempDiv.textContent = text;
        return tempDiv.clientHeight;
    }

    /**
     * Clean up all pool resources
     * Should be called when the pool is no longer needed
     */
    cleanup(): void {
        // Remove all pooled elements from DOM
        [...this.normalDivPool, ...this.fixedWidthDivPool].forEach(div => {
            if (div.parentNode) {
                div.parentNode.removeChild(div);
            }
        });

        // Remove any in-use elements from DOM
        [...this.inUseNormalDivs, ...this.inUseFixedWidthDivs].forEach(div => {
            if (div.parentNode) {
                div.parentNode.removeChild(div);
            }
        });

        // Clear all pools and sets
        this.normalDivPool = [];
        this.fixedWidthDivPool = [];
        this.inUseNormalDivs.clear();
        this.inUseFixedWidthDivs.clear();
    }

    /**
     * Create a new normal measurement div
     */
    private createNormalDiv(): HTMLDivElement {
        const tempDiv = document.createElement('div');
        tempDiv.style.position = 'absolute';
        tempDiv.style.visibility = 'hidden';
        tempDiv.style.top = '-9999px'; // Ensure it's completely off-screen
        tempDiv.style.left = '-9999px';
        document.body.appendChild(tempDiv);
        return tempDiv;
    }

    /**
     * Create a new fixed-width measurement div
     */
    private createFixedWidthDiv(): HTMLDivElement {
        const tempDiv = document.createElement('div');
        tempDiv.style.position = 'absolute';
        tempDiv.style.visibility = 'hidden';
        tempDiv.style.top = '-9999px'; // Ensure it's completely off-screen
        tempDiv.style.left = '-9999px';
        tempDiv.style.display = 'inline-block';
        document.body.appendChild(tempDiv);
        return tempDiv;
    }

    /**
     * Apply font styles to a div element
     */
    private applyFontStyles(tempDiv: HTMLDivElement, fontStyles: FontStyles, fontSize: number): void {
        tempDiv.style.fontFamily = fontStyles.family;
        tempDiv.style.fontSize = `${fontSize}px`;
        
        if (fontStyles.weight) {
            tempDiv.style.fontWeight = fontStyles.weight;
        } else {
            tempDiv.style.fontWeight = 'normal'; // Reset to default
        }
        
        if (fontStyles.stretch) {
            tempDiv.style.fontStretch = fontStyles.stretch;
        } else {
            tempDiv.style.fontStretch = 'normal'; // Reset to default
        }
    }

    /**
     * Clear div content and reset any dynamic styles
     */
    private clearDivContent(tempDiv: HTMLDivElement): void {
        tempDiv.textContent = '';
        // Reset dynamic styles that might have changed during measurement
        tempDiv.style.width = '';
        tempDiv.style.maxWidth = '';
    }

    /**
     * Get pool statistics for debugging/monitoring
     */
    getPoolStats(): { normalPoolSize: number, fixedWidthPoolSize: number, inUseNormal: number, inUseFixedWidth: number } {
        return {
            normalPoolSize: this.normalDivPool.length,
            fixedWidthPoolSize: this.fixedWidthDivPool.length,
            inUseNormal: this.inUseNormalDivs.size,
            inUseFixedWidth: this.inUseFixedWidthDivs.size
        };
    }
}