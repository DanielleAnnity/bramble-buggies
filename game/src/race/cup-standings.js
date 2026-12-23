// Points across the three rounds of the Bramble Cup.
const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export class CupStandings {
  constructor(courses) {
    this.courses = courses;
    this.round = 0;
    this.totals = new Map();
  }

  get course() {
    return this.courses[this.round];
  }

  get finished() {
    return this.round >= this.courses.length;
  }

  /** Bank a race: returns its rows with the points earned and the running total. */
  bank(rows) {
    this.round += 1;
    return rows.map((row) => {
      const points = POINTS[row.place - 1] ?? 0;
      const total = (this.totals.get(row.racer.id) ?? 0) + points;
      this.totals.set(row.racer.id, total);
      return { ...row, points, total };
    });
  }

  /** After the last race the table is the cup's: by points, ties to whoever won the last race. */
  finalTable(rows) {
    return rows.slice().sort((a, b) => b.total - a.total || a.place - b.place).map((row, i) => ({ ...row, place: i + 1 }));
  }

  /** The next grid lines up in reverse cup order, so leaders start from the back. */
  gridOrder(racers) {
    return racers.slice().sort((a, b) => (this.totals.get(a.id) ?? 0) - (this.totals.get(b.id) ?? 0));
  }

  placeOf(racer) {
    const mine = this.totals.get(racer.id) ?? 0;
    return 1 + [...this.totals.values()].filter((total) => total > mine).length;
  }
}
