"""Small Tkinter interface for searching locally stored vacancies."""

from __future__ import annotations

from collections.abc import Sequence
from webbrowser import open_new_tab

from jobradar.config import Settings
from jobradar.database.engine import (
    create_engine,
    create_session_factory,
    session_scope,
)
from jobradar.database.models import Vacancy
from jobradar.services.jobs import VacancyFilters, list_vacancies
from jobradar.sources.registry import available_sources

ALL_SOURCES = "All sources"


def filters_from_controls(query: str, source: str) -> VacancyFilters:
    """Build query filters from the desktop search controls."""
    cleaned_query = query.strip()
    return VacancyFilters(
        query=cleaned_query or None,
        source=None if source == ALL_SOURCES else source,
        limit=500,
    )


def run_desktop() -> None:
    """Open the local desktop window and query the configured database."""
    import tkinter as tk
    from tkinter import messagebox, ttk

    settings = Settings.from_environment()
    root = tk.Tk()
    root.title("JobRadar — Job search")
    root.geometry("1120x760")
    root.minsize(820, 560)

    query_value = tk.StringVar()
    source_value = tk.StringVar(value=ALL_SOURCES)
    status_value = tk.StringVar(value="Ready")
    records: dict[str, Vacancy] = {}

    search_bar = ttk.Frame(root, padding=(12, 12, 12, 8))
    search_bar.pack(fill=tk.X)
    ttk.Label(search_bar, text="Search jobs").pack(side=tk.LEFT, padx=(0, 8))
    search_entry = ttk.Entry(search_bar, textvariable=query_value)
    search_entry.pack(side=tk.LEFT, fill=tk.X, expand=True, padx=(0, 8))
    source_box = ttk.Combobox(
        search_bar,
        textvariable=source_value,
        values=(ALL_SOURCES, *available_sources()),
        state="readonly",
        width=18,
    )
    source_box.pack(side=tk.LEFT, padx=(0, 8))

    content = ttk.Panedwindow(root, orient=tk.VERTICAL)
    content.pack(fill=tk.BOTH, expand=True, padx=12, pady=(0, 8))

    listing_panel = ttk.Frame(content)
    details_panel = ttk.Frame(content, padding=(0, 8, 0, 0))
    content.add(listing_panel, weight=4)
    content.add(details_panel, weight=2)

    columns = ("title", "company", "location", "source", "category")
    table = ttk.Treeview(
        listing_panel,
        columns=columns,
        show="headings",
        selectmode="browse",
    )
    headings = {
        "title": ("Job title", 380),
        "company": ("Company", 200),
        "location": ("Location", 140),
        "source": ("Source", 110),
        "category": ("Category", 150),
    }
    for column, (label, width) in headings.items():
        table.heading(column, text=label)
        table.column(column, width=width, minwidth=80, stretch=column == "title")

    vertical_scroll = ttk.Scrollbar(
        listing_panel, orient=tk.VERTICAL, command=table.yview
    )
    table.configure(yscrollcommand=vertical_scroll.set)
    table.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
    vertical_scroll.pack(side=tk.RIGHT, fill=tk.Y)

    detail_text = tk.Text(details_panel, height=8, wrap=tk.WORD, state=tk.DISABLED)
    detail_text.pack(fill=tk.BOTH, expand=True, pady=(0, 8))
    open_button = ttk.Button(
        details_panel,
        text="Open original vacancy",
        state=tk.DISABLED,
    )
    open_button.pack(anchor=tk.E)

    def show_details(_event: object = None) -> None:
        selected = table.selection()
        detail_text.configure(state=tk.NORMAL)
        detail_text.delete("1.0", tk.END)
        if not selected:
            detail_text.configure(state=tk.DISABLED)
            open_button.configure(state=tk.DISABLED, command=lambda: None)
            return

        vacancy = records.get(selected[0])
        if vacancy is None:
            detail_text.configure(state=tk.DISABLED)
            open_button.configure(state=tk.DISABLED, command=lambda: None)
            return

        lines = (
            vacancy.source_title,
            f"Company: {vacancy.company or 'Not listed'}",
            f"Location: {vacancy.location or 'Not listed'}",
            f"Source: {vacancy.source}",
            f"Category: {vacancy.category or 'unknown'}",
            f"Original listing: {vacancy.source_url}",
        )
        detail_text.insert("1.0", "\n".join(lines))
        detail_text.configure(state=tk.DISABLED)
        open_button.configure(
            state=tk.NORMAL,
            command=lambda: open_new_tab(vacancy.source_url),
        )

    def refresh_results(_event: object = None) -> None:
        nonlocal records
        engine = create_engine(settings)
        try:
            with session_scope(create_session_factory(engine)) as session:
                vacancies = list_vacancies(
                    session,
                    filters_from_controls(query_value.get(), source_value.get()),
                )
                snapshots: Sequence[Vacancy] = tuple(vacancies)
        except Exception as error:
            status_value.set(f"Could not load vacancies ({type(error).__name__})")
            messagebox.showerror(
                "JobRadar",
                "Could not read the configured database. "
                "Check the database settings and migrations.",
                parent=root,
            )
            return
        finally:
            engine.dispose()

        records = {str(vacancy.id): vacancy for vacancy in snapshots}
        table.delete(*table.get_children())
        for vacancy in snapshots:
            table.insert(
                "",
                tk.END,
                iid=str(vacancy.id),
                values=(
                    vacancy.source_title,
                    vacancy.company or "",
                    vacancy.location or "",
                    vacancy.source,
                    vacancy.category or "unknown",
                ),
            )
        status_value.set(f"{len(snapshots)} vacancies")
        show_details()

    table.bind("<<TreeviewSelect>>", show_details)
    search_entry.bind("<Return>", refresh_results)
    source_box.bind("<<ComboboxSelected>>", refresh_results)
    ttk.Button(search_bar, text="Search", command=refresh_results).pack(
        side=tk.LEFT
    )
    ttk.Label(root, textvariable=status_value, anchor=tk.W, padding=(12, 4)).pack(
        fill=tk.X
    )
    root.after(0, refresh_results)
    search_entry.focus_set()
    root.mainloop()
