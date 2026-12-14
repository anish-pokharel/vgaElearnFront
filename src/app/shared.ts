import { Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild, AfterViewInit } from '@angular/core';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

@Component({
  selector: 'app-chart',
  template: `@if (!labels.length) { <div class="empty">No data yet</div> }
    <div class="chart-box" [hidden]="!labels.length"><canvas #c></canvas></div>`,
})
export class ChartBox implements AfterViewInit, OnChanges, OnDestroy {
  @Input() type: any = 'bar';
  @Input() labels: any[] = [];
  @Input() data: number[] = [];
  @Input() label = '';
  @Input() max?: number;
  @ViewChild('c') canvas!: ElementRef<HTMLCanvasElement>;
  private chart?: Chart;
  ngAfterViewInit() { this.draw(); }
  ngOnChanges() { if (this.canvas) this.draw(); }
  ngOnDestroy() { this.chart?.destroy(); }
  private draw() {
    this.chart?.destroy();
    const round = this.type === 'doughnut';
    this.chart = new Chart(this.canvas.nativeElement, {
      type: this.type,
      data: { labels: this.labels, datasets: [{ label: this.label, data: this.data, borderColor: '#2457c5', tension: 0.25,
        backgroundColor: round ? ['#1f8a5b', '#c2413b', '#a8b0bd'] : '#2457c5' }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: round } },
        scales: round ? {} : { y: { beginAtZero: true, suggestedMax: this.max } } },
    });
  }
}

export const when = (d: any) => d ? new Date(d).toLocaleString() : '';
export const idOf = (x: any) => x?._id ?? x ?? '';
export const toggle = (list: string[], id: string) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];
