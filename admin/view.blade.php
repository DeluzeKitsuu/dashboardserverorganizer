<div class="row">
    <div class="col-md-8">
        <div class="box box-primary">
            <div class="box-header with-border">
                <h3 class="box-title">Dashboard Server Organizer</h3>
            </div>
            <div class="box-body">
                <p>
                    The <strong>Server Groups &amp; Color-Coded Folders</strong> extension is currently active on the main Client Dashboard (<code>/</code>).
                </p>
                <ul>
                    <li>Users can create custom server folders with <strong>8 identity color options</strong>.</li>
                    <li>Supports priority reordering (<strong>Move Up</strong> / <strong>Move Down</strong>) so high-priority servers always stay at the top.</li>
                    <li>Includes a <em>Folder Focus Mode</em> toggle to automatically hide grouped servers from the default list below and prevent duplicates.</li>
                </ul>
            </div>
        </div>
    </div>

    <div class="col-md-4">
        <div class="box box-info">
            <div class="box-header with-border">
                <h3 class="box-title">Usage Statistics</h3>
            </div>
            <div class="box-body" id="organizer-admin-stats">
                <p class="text-muted">Loading statistics...</p>
            </div>
        </div>
    </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', function () {
    fetch('/api/client/extensions/dashboardserverorganizer/admin/stats', {
        headers: { 'Accept': 'application/json' }
    })
    .then(function (r) { return r.json(); })
    .then(function (res) {
        var d = res.data || {};
        var box = document.getElementById('organizer-admin-stats');
        box.innerHTML =
            '<p><strong>Total Folders Created:</strong> ' + (d.total_groups || 0) + '</p>' +
            '<p><strong>Total Organized Servers:</strong> ' + (d.total_organized_servers || 0) + '</p>' +
            '<p><strong>Active Users:</strong> ' + (d.active_users || 0) + ' users</p>';
    })
    .catch(function () {
        document.getElementById('organizer-admin-stats').innerHTML =
            '<p class="text-danger">Failed to load statistics.</p>';
    });
});
</script>