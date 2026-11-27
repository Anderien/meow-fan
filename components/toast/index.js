Component({
  data: { msg: '', on: false },
  methods: {
    show(msg) {
      clearTimeout(this._t);
      this.setData({ msg: msg, on: true });
      this._t = setTimeout(() => this.setData({ on: false }), 1800);
    }
  }
});
