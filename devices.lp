<? --[[
*  Pi-hole: A black hole for Internet advertisements
*  (c) 2026 Pi-hole, LLC (https://pi-hole.net)
*  Network-wide ad blocking via your own hardware.
*
*  This file is copyright under the latest version of the EUPL.
*  Please see LICENSE file for your rights under this license.
--]]

mg.include('scripts/lua/header_authenticated.lp','r')
?>
<!-- Title/Header -->
<div class="app-content-header">
    <div class="container-fluid">
        <div class="row">
            <div class="col-12">
                <h1 class="mb-0">Device activity</h1>
            </div>
        </div>
    </div>
</div>

<div class="app-content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-md-12">
                <div class="card" id="devices-card">
                    <div class="card-header">
                        <h3 class="card-title">Queries of the last 24 hours, per device</h3>
                    </div>
                    <div class="card-body">
                        <div class="row mb-3">
                            <div class="col-lg-6 mb-2">
                                <label for="device-select">Devices (search by name, MAC address or vendor)</label>
                                <select id="device-select" class="form-select" multiple></select>
                            </div>
                            <div class="col-lg-3 mb-2">
                                <label for="chart-type">Chart</label>
                                <select id="chart-type" class="form-select">
                                    <option value="line">Lines</option>
                                    <option value="bar">Stacked bars</option>
                                    <option value="doughnut">Share of the queries</option>
                                </select>
                            </div>
                            <div class="col-lg-3 mb-2">
                                <label for="preset-select">Saved views</label>
                                <div class="input-group">
                                    <select id="preset-select" class="form-select">
                                        <option value="">Choose a saved view</option>
                                    </select>
                                    <button type="button" id="preset-delete" class="btn btn-outline-danger" title="Delete the saved view" disabled><i class="fas fa-trash"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="row mb-3">
                            <div class="col-lg-6 mb-2">
                                <div class="input-group">
                                    <input type="text" id="preset-name" class="form-control" maxlength="60" placeholder="Name of this view">
                                    <button type="button" id="preset-save" class="btn btn-secondary">Save this view</button>
                                </div>
                            </div>
                            <div class="col-lg-6 mb-2">
                                <button type="button" id="preset-export" class="btn btn-outline-secondary"><i class="fas fa-download"></i> Export saved views</button>
                                <button type="button" id="preset-import" class="btn btn-outline-secondary"><i class="fas fa-upload"></i> Import</button>
                                <input type="file" id="preset-file" accept="application/json,.json" hidden>
                            </div>
                        </div>
                        <p id="devices-hint" class="text-muted">Loading the devices ...</p>
                        <div id="devices-chart-box" style="height: 340px" hidden>
                            <canvas id="deviceChart"></canvas>
                        </div>
                    </div>
                    <!-- /.card-body -->
                </div>
                <!-- /.card -->
            </div>
        </div>
        <!-- /.row -->
    </div><!-- /.container-fluid -->
</div><!-- /.app-content -->

<script src="<?=pihole.fileversion('scripts/js/charts.js')?>"></script>
<script src="<?=pihole.fileversion('scripts/js/devices.js')?>"></script>

<? mg.include('scripts/lua/footer.lp','r')?>
