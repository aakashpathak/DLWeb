import SwiftUI
import UserNotifications

struct SettingsView: View {
    @Environment(TaskStore.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    @State private var apiKey = Keychain.get(Keychain.apiKey) ?? ""
    @State private var serverToken = Keychain.get(Keychain.serverToken) ?? ""
    @State private var check: CheckState = .idle
    @State private var notificationStatus: UNAuthorizationStatus = .notDetermined
    @State private var confirmDeleteAll = false
    @State private var showAdvanced = false

    private let env = AppEnvironment.shared

    enum CheckState: Equatable {
        case idle, checking
        case ok(String)
        case failed(String)
    }

    private var isSmart: Bool { !apiKey.trimmed.isEmpty || !store.settings.serverURL.trimmed.isEmpty }

    var body: some View {
        NavigationStack {
            Form {
                smartSection
                routineSection
                remindersSection
                dataSection
                aboutSection
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }.fontWeight(.semibold)
                }
            }
            .task { notificationStatus = await env.notifications.status() }
            .onChange(of: apiKey) { _, value in
                Keychain.set(Keychain.apiKey, value.trimmed.isEmpty ? nil : value.trimmed)
                check = .idle
            }
            .onChange(of: serverToken) { _, value in
                Keychain.set(Keychain.serverToken, value.trimmed.isEmpty ? nil : value.trimmed)
                check = .idle
            }
        }
    }

    // MARK: Smart planning

    private var smartSection: some View {
        @Bindable var store = store
        return Section {
            HStack(spacing: 12) {
                Image(systemName: isSmart ? "sparkles" : "cpu")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(width: 30, height: 30)
                    .background(isSmart ? Color.indigo : Color.gray, in: .rect(cornerRadius: 7, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text(isSmart ? "Smart planning is on" : "Planning on this iPhone")
                        .font(.body.weight(.semibold))
                    Text(isSmart ? "Understands anything you say." : "Built-in rules. Add a key for smarter plans.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .padding(.vertical, 2)

            SecureField("API key", text: $apiKey)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .textContentType(.password)

            if showAdvanced || !store.settings.serverURL.isEmpty {
                TextField("Server address (optional)", text: $store.settings.serverURL)
                    .keyboardType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                SecureField("Server token (optional)", text: $serverToken)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
            }

            Button {
                Task { await runCheck() }
            } label: {
                HStack {
                    Text("Test Connection")
                    Spacer()
                    switch check {
                    case .idle: EmptyView()
                    case .checking: ProgressView()
                    case .ok: Image(systemName: "checkmark.circle.fill").foregroundStyle(.green)
                    case .failed: Image(systemName: "xmark.octagon.fill").foregroundStyle(.red)
                    }
                }
            }
            .disabled(!isSmart || check == .checking)

            if case .ok(let message) = check {
                Text(message).font(.footnote).foregroundStyle(.secondary)
            } else if case .failed(let message) = check {
                Text(message).font(.footnote).foregroundStyle(.red)
            }
        } header: {
            Text("Smart Planning")
        } footer: {
            VStack(alignment: .leading, spacing: 6) {
                Text("Paste an Anthropic API key. It stays in this iPhone’s Keychain and is only sent to plan your tasks. Without one, Runway still plans with built-in rules, even offline.")
                if !showAdvanced && store.settings.serverURL.isEmpty {
                    Button("Use your own server instead") { withAnimation { showAdvanced = true } }
                        .font(.footnote.weight(.semibold))
                }
            }
        }
    }

    private func runCheck() async {
        check = .checking
        do {
            let message = try await SmartPlanner(config: env.smartConfig).check()
            check = .ok(message)
        } catch {
            check = .failed(error.localizedDescription)
        }
    }

    // MARK: Routine

    private var routineSection: some View {
        Section {
            ForEach(PrefKey.allCases) { key in
                Stepper(value: Binding(get: { store.prefs[key] }, set: { store.prefs[key] = $0 }),
                        in: key.range, step: key.increment) {
                    HStack(spacing: 12) {
                        Image(systemName: key.symbol)
                            .foregroundStyle(.tint)
                            .frame(width: 24)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(key.label)
                            Text(store.prefs.display(key))
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                                .monospacedDigit()
                                .contentTransition(.numericText())
                        }
                    }
                    .animation(.snappy, value: store.prefs[key])
                }
            }
        } header: {
            Text("Your Routine")
        } footer: {
            Text("Runway uses these times when it plans. You can also change any step in a plan and choose “Always use this.”")
        }
    }

    // MARK: Reminders

    private var remindersSection: some View {
        @Bindable var store = store
        return Section {
            Toggle(isOn: $store.settings.notificationsEnabled) {
                Label("Remind me at each step", systemImage: "bell.badge.fill")
            }
            .onChange(of: store.settings.notificationsEnabled) { _, on in
                guard on else { return }
                Task {
                    _ = await env.notifications.requestAuthorization()
                    notificationStatus = await env.notifications.status()
                }
            }
            if notificationStatus == .denied && store.settings.notificationsEnabled {
                Button {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(url) }
                } label: {
                    Label("Notifications are off in Settings", systemImage: "exclamationmark.triangle.fill")
                        .foregroundStyle(.orange)
                }
            }
        } header: {
            Text("Reminders")
        } footer: {
            Text("Wake-up, leave-now, and start alerts break through Focus as Time Sensitive.")
        }
    }

    // MARK: Data

    private var dataSection: some View {
        Section {
            ShareLink(item: store.exportJSON(), preview: SharePreview("Runway plans")) {
                Label("Export Plans", systemImage: "square.and.arrow.up")
            }
            Button {
                store.settings.hasSeenWelcome = false
                dismiss()
                Task { @MainActor in
                    try? await Task.sleep(nanoseconds: 600_000_000)
                    router.sheet = .welcome
                }
            } label: {
                Label("Show Welcome", systemImage: "hand.wave")
            }
            Button(role: .destructive) {
                confirmDeleteAll = true
            } label: {
                Label("Delete All Plans", systemImage: "trash")
                    .foregroundStyle(.red)
            }
            .disabled(store.tasks.isEmpty)
            .confirmationDialog("Delete all \(store.tasks.count) plans?", isPresented: $confirmDeleteAll, titleVisibility: .visible) {
                Button("Delete All", role: .destructive) { store.removeAll() }
            } message: {
                Text("This can’t be undone.")
            }
        } header: {
            Text("Your Data")
        } footer: {
            Text("Plans are saved only on this iPhone.")
        }
    }

    private var aboutSection: some View {
        Section {
            LabeledContent("Version", value: Self.version)
        }
    }

    private static var version: String {
        let info = Bundle.main.infoDictionary
        let short = info?["CFBundleShortVersionString"] as? String ?? "1.0"
        let build = info?["CFBundleVersion"] as? String ?? "1"
        return "\(short) (\(build))"
    }
}
