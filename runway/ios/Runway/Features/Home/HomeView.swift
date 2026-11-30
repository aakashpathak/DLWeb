import SwiftUI

struct HomeView: View {
    @Environment(TaskStore.self) private var store
    @Environment(Router.self) private var router
    @Environment(PlanQueue.self) private var queue
    @State private var confirmClear = false
    private let env = AppEnvironment.shared

    var body: some View {
        @Bindable var router = router
        NavigationStack {
            TimelineView(.periodic(from: .now, by: 15)) { _ in
                content(now: AppClock.now)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Runway")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Settings", systemImage: "gearshape") { router.sheet = .settings }
                }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                CaptureBar(
                    onType: { router.sheet = .capture(CaptureRequest()) },
                    onSpeak: { router.sheet = .capture(CaptureRequest(listen: true)) }
                )
            }
        }
        .overlay(alignment: .top) {
            if let banner = router.banner {
                BannerView(banner: banner)
                    .padding(.horizontal, 16)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .onTapGesture { router.banner = nil }
                    .id(banner.id)
            }
        }
        .animation(.spring(duration: 0.45, bounce: 0.25), value: router.banner)
        .sheet(item: $router.sheet) { sheet in
            sheetContent(sheet)
                .environment(store)
                .environment(router)
                .environment(queue)
        }
        .onChange(of: store.lastSpawned?.id) { _, id in
            guard id != nil, let next = store.lastSpawned else { return }
            let when = next.anchor.map { Fmt.dayAndTime($0, now: AppClock.now) } ?? next.repeatRule.label
            router.show(Banner(symbol: "repeat", title: "Next one is planned", subtitle: "\(next.title) · \(when)"))
            store.clearLastSpawned()
        }
        .onChange(of: store.tasks.count) { old, new in
            guard new > old, store.settings.notificationsEnabled, !env.isDemo else { return }
            Task { _ = await env.notifications.requestAuthorization() }
        }
        .task { await startUp() }
    }

    // MARK: Content

    private func content(now: Date) -> some View {
        let groups = Schedule.groups(store.tasks, now: now, calendar: store.calendar)
        let overlaps = Schedule.overlaps(in: store.tasks)
        let upNext = Schedule.upNext(in: store.tasks, now: now)

        return ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    Text(now.formatted(.dateTime.weekday(.wide).month(.wide).day()))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .textCase(.uppercase)
                        .padding(.bottom, -16)

                    if let upNext {
                        UpNextCard(item: upNext, now: now,
                                   onDone: { store.setStep(upNext.step.id, of: upNext.task.id, done: true) },
                                   onOpen: { withAnimation(.snappy) { router.focus(upNext.task.id) } })
                            .transition(.scale(scale: 0.96).combined(with: .opacity))
                    }

                    if !queue.pending.isEmpty {
                        VStack(spacing: 12) {
                            ForEach(queue.pending) { item in PendingCard(text: item.text) }
                        }
                        .transition(.opacity)
                    }

                    if store.tasks.isEmpty && queue.pending.isEmpty {
                        EmptyHome { example in router.sheet = .capture(CaptureRequest(text: example)) }
                    }

                    ForEach(groups) { group in
                        section(group, now: now, overlaps: overlaps)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 4)
                .padding(.bottom, 24)
                .animation(.snappy, value: store.tasks)
                .animation(.snappy, value: queue.pending)
                .animation(.snappy, value: router.expanded)
                // Haptic when the step to do now changes.
                .sensoryFeedback(.impact(weight: .medium), trigger: upNext?.step.id)
            }
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: router.scrollTarget) { _, target in
                guard let target else { return }
                // Put the card's top edge just below the navigation bar and its blur.
                withAnimation(.snappy) { proxy.scrollTo(Self.marker(target), anchor: UnitPoint(x: 0.5, y: 0.17)) }
                router.scrollTarget = nil
            }
        }
    }

    private static func marker(_ id: UUID) -> String { "top-\(id.uuidString)" }

    private func section(_ group: TaskGroup, now: Date, overlaps: [UUID: [PlanTask]]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(group.title)
                    .font(.title3.weight(.bold))
                Text("\(group.tasks.count)")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.secondary)
                Spacer()
                if group.kind == .done {
                    Button("Clear") { confirmClear = true }
                        .font(.subheadline.weight(.semibold))
                        .confirmationDialog("Clear finished plans?", isPresented: $confirmClear, titleVisibility: .visible) {
                            Button("Clear \(group.tasks.count) Done", role: .destructive) {
                                withAnimation(.snappy) { group.tasks.forEach { store.remove($0.id) } }
                            }
                        }
                }
            }
            .padding(.horizontal, 4)
            .accessibilityAddTraits(.isHeader)

            ForEach(group.tasks) { task in
                VStack(spacing: 0) {
                    // Zero-height scroll marker just above the card. Its own id, because the
                    // ForEach already tags the whole (tall) card with task.id.
                    Color.clear.frame(height: 0).id(Self.marker(task.id))
                    card(task, now: now, overlaps: overlaps[task.id] ?? [])
                }
            }
        }
    }

    private func card(_ task: PlanTask, now: Date, overlaps: [PlanTask]) -> some View {
        TaskCard(
            task: task,
            now: now,
            overlaps: overlaps,
            isExpanded: router.expanded.contains(task.id),
            onExpand: { withAnimation(.snappy) { router.toggle(task.id) } },
            onToggleStep: { step in store.toggleStep(step.id, of: task.id) },
            onDuration: { step in router.sheet = .duration(task: task.id, step: step.id) },
            onEdit: { router.sheet = .edit(task.id) },
            onCalendar: { router.sheet = .calendar(task.id) },
            onComplete: { withAnimation(.snappy) { task.isDone ? store.reopen(task.id) : store.complete(task.id) } },
            onDelete: { withAnimation(.snappy) { store.remove(task.id) } }
        )
    }

    // MARK: Sheets

    @ViewBuilder
    private func sheetContent(_ sheet: ActiveSheet) -> some View {
        switch sheet {
        case .capture(let request):
            CaptureSheet(request: request) { text in env.plan(text) }
        case .settings:
            SettingsView()
        case .edit(let id):
            if let task = store.task(id) { EditTaskSheet(task: task) }
        case .duration(let taskID, let stepID):
            if let task = store.task(taskID), let step = task.steps.first(where: { $0.id == stepID }) {
                DurationSheet(task: task, step: step)
            }
        case .calendar(let id):
            if let task = store.task(id) {
                CalendarEventSheet(task: task) { router.sheet = nil }
                    .ignoresSafeArea()
            }
        case .welcome:
            WelcomeView()
        }
    }

    private func startUp() async {
        // Presenting a sheet in the very first frame can be dropped; wait until the window is up.
        try? await Task.sleep(for: .milliseconds(400))
        if env.isDemo {
            showDemoScreen()
        } else if !store.settings.hasSeenWelcome {
            router.sheet = .welcome
        }
    }

    /// Screenshot mode: open the screen named by `-RunwayScreen`.
    private func showDemoScreen() {
        let dentist = DemoData.dentistID
        switch env.demoScreen {
        case "plan":
            router.focus(dentist)
        case "capture":
            let text = UserDefaults.standard.string(forKey: "RunwayDemoTranscript") ?? "Dentist at 8 tomorrow at Bright Smile"
            router.sheet = .capture(CaptureRequest(listen: true, text: text))
        case "settings":
            router.sheet = .settings
        case "welcome":
            router.sheet = .welcome
        case "edit":
            router.sheet = .edit(dentist)
        case "duration":
            if let step = store.task(dentist)?.steps.first(where: { $0.prefKey == .shower }) {
                router.expanded.insert(dentist)
                router.sheet = .duration(task: dentist, step: step.id)
            }
        default:
            break
        }
    }
}

/// Shown while a new plan is being worked out.
private struct PendingCard: View {
    let text: String
    @State var pulse = false

    var body: some View {
        HStack(spacing: 14) {
            ZStack {
                Circle().fill(Color.accentColor.opacity(0.12))
                ProgressView()
            }
            .frame(width: 42, height: 42)
            VStack(alignment: .leading, spacing: 4) {
                Text(text)
                    .font(.headline)
                    .lineLimit(2)
                Text("Working backwards…")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .opacity(pulse ? 0.45 : 1)
            }
            Spacer(minLength: 0)
        }
        .padding(16)
        .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 22, style: .continuous))
        .onAppear {
            withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) { pulse = true }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Planning \(text)")
    }
}

/// First run, or everything is cleared: say what Runway does and give one-tap examples.
private struct EmptyHome: View {
    var onExample: (String) -> Void

    let examples = [
        ("stethoscope", "Dentist at 8 tomorrow at Bright Smile"),
        ("briefcase.fill", "Be at work by 9 on Monday"),
        ("airplane", "Flight to Denver Friday at 7am"),
        ("phone.fill", "Call the insurance company"),
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            VStack(alignment: .leading, spacing: 10) {
                Image(systemName: "point.topleft.down.to.point.bottomright.curvepath.fill")
                    .font(.system(size: 34, weight: .semibold))
                    .foregroundStyle(.tint)
                Text("Where do you need to be?")
                    .font(.title2.weight(.bold))
                Text("Say it the way you’d tell a friend. Runway works backwards from that time (waking up, getting ready, the drive) so you’re never rushing.")
                    .font(.body)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            VStack(alignment: .leading, spacing: 0) {
                Text("Try one")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .textCase(.uppercase)
                    .padding(.horizontal, 16)
                    .padding(.top, 14)
                    .padding(.bottom, 6)
                ForEach(Array(examples.enumerated()), id: \.offset) { index, example in
                    if index > 0 { Divider().padding(.leading, 52) }
                    Button { onExample(example.1) } label: {
                        HStack(spacing: 12) {
                            Image(systemName: example.0)
                                .font(.body.weight(.semibold))
                                .foregroundStyle(.tint)
                                .frame(width: 24)
                            Text(example.1)
                                .foregroundStyle(.primary)
                                .multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            Image(systemName: "arrow.up.forward")
                                .font(.footnote.weight(.semibold))
                                .foregroundStyle(.tertiary)
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 13)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.bottom, 4)
            .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 22, style: .continuous))
        }
        .padding(.top, 8)
    }
}
